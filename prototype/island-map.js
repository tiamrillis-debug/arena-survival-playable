import * as THREE from 'three';

// Blockout data remains in the documented southwest-origin, meter-based coordinate system.
// Convert to the prototype's local convention (north is -Z, camera yaw 0 points north).
const world = (x, z) => new THREE.Vector3(x - 5000, 0, 5000 - z);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export function createIslandMap(scene, {manifest, pois, sectors, roads}) {
  const root = new THREE.Group();
  root.name = 'Ilha de Várzea — blockout 1.0';
  const mats = {
    grass: new THREE.MeshLambertMaterial({color:0x536a43,vertexColors:true}),
    ocean: new THREE.MeshLambertMaterial({color:0x315e68}),
    river: new THREE.MeshLambertMaterial({color:0x477e88}),
    road: new THREE.MeshLambertMaterial({color:0x56564c}),
    secondary: new THREE.MeshLambertMaterial({color:0x777568}),
    roof: new THREE.MeshLambertMaterial({color:0x55473d}),
    concrete: new THREE.MeshLambertMaterial({color:0x817f74}),
    glass: new THREE.MeshLambertMaterial({color:0x638184}),
    trunk: new THREE.MeshLambertMaterial({color:0x554331}),
    leaves: new THREE.MeshLambertMaterial({color:0x36583a}),
    industrial: new THREE.MeshLambertMaterial({color:0x626966}),
    sand: new THREE.MeshLambertMaterial({color:0xb7a47a}),
    highlight: new THREE.MeshLambertMaterial({color:0xc8974b})
  };
  const poiById = new Map(pois.map(p=>[p.id,p]));
  const toWorld = (x,z)=>world(x,z);
  const terrainHeight = (x,z)=>{
    const dx=(x-5000)/4950, dz=(z-5000)/4800;
    const radius=Math.sqrt(dx*dx+dz*dz), edge=1-radius;
    if(edge<0)return -14;
    let h=3+Math.min(15,edge*180);
    const hills=[
      [2600,7600,155,980],[4200,8500,95,720],[9000,9000,115,700],
      [7900,2600,48,850],[6800,1500,25,900],[3700,2200,35,900]
    ];
    for(const [cx,cz,peak,r] of hills){const d=Math.hypot(x-cx,z-cz);h+=peak*Math.exp(-(d*d)/(2*r*r));}
    // Gentle long-form variation, not random terrain noise.
    h+=7*Math.sin(x*.0011+z*.0004)+5*Math.sin(z*.0014-x*.0005);
    return clamp(h,0,360);
  };
  const pos=(x,z,y=terrainHeight(x,z))=>{const p=toWorld(x,z);p.y=y;return p;};

  // Ocean plane and a deterministic 72×72 terrain grid; the edge falls beneath sea level.
  const ocean=new THREE.Mesh(new THREE.PlaneGeometry(18000,18000),mats.ocean);
  ocean.rotation.x=-Math.PI/2;ocean.position.y=-1;root.add(ocean);
  const n=72, geo=new THREE.PlaneGeometry(10000,10000,n,n), pa=geo.attributes.position;
  const colors=[];
  for(let i=0;i<pa.count;i++){
    const wx=pa.getX(i), wz=-pa.getY(i), x=wx+5000, z=5000-wz;
    const h=terrainHeight(x,z);pa.setZ(i,h);
    const edge=1-Math.hypot((x-5000)/4950,(z-5000)/4800);
    const c=edge<.025?new THREE.Color(0xb7a47a):new THREE.Color(0x536a43);
    const forest=(x>1500&&x<4000&&z>6200)||(x>6400&&x<9000&&z<3600);
    if(forest&&edge>.05)c.lerp(new THREE.Color(0x2f5135),.48);
    if(h>80)c.lerp(new THREE.Color(0x665e4b),Math.min(.45,h/600));
    colors.push(c.r,c.g,c.b);
  }
  pa.needsUpdate=true;geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));geo.computeVertexNormals();
  const land=new THREE.Mesh(geo,mats.grass);land.rotation.x=-Math.PI/2;land.position.y=0;land.receiveShadow=true;root.add(land);

  // Broad river corridor, inferred to follow the documented NW-to-south/east drainage.
  const riverPts=[[3000,9300],[3500,8000],[3900,6900],[4500,6100],[5000,5200],[5250,4050],[5900,3150],[6650,2250],[7000,1000]];
  addRibbon(root,riverPts,22,mats.river,3,terrainHeight,toWorld);
  // Primary and secondary road graph is stored as POI connections in roads.json.
  for(const rd of roads.roads){
    const a=poiById.get(rd.from_poi),b=poiById.get(rd.to_poi);if(!a||!b)continue;
    const ax=a.center.x,az=a.center.z,bx=b.center.x,bz=b.center.z;
    const mx=(ax+bx)/2 + (bz-az)*.055, mz=(az+bz)/2-(bx-ax)*.055;
    addRibbon(root,[[ax,az],[mx,mz],[bx,bz]],rd.width_m/2,rd.class==='primary'?mats.road:mats.secondary,.75,terrainHeight,toWorld);
  }
  // Low-cost instanced tree clusters, deliberately clear of POIs and road corridors.
  const rng=seeded(41029), treeA=new THREE.InstancedMesh(new THREE.CylinderGeometry(.7,1.3,9,5),mats.trunk,240), treeB=new THREE.InstancedMesh(new THREE.ConeGeometry(5.5,15,6),mats.leaves,240);
  const dummy=new THREE.Object3D();let count=0;
  while(count<240){
    const x=300+rng()*9400,z=300+rng()*9400;
    const region=(x<4200&&z>6100)||(x>6200&&z<3600)||(x>7000&&z>7600)||(x<1800&&z<3000);
    if(!region||terrainHeight(x,z)<3||pois.some(p=>Math.hypot(x-p.center.x,z-p.center.z)<260))continue;
    const y=terrainHeight(x,z),p=toWorld(x,z);dummy.position.set(p.x,y+4.5,p.z);dummy.rotation.y=rng()*6.28;dummy.scale.setScalar(.7+rng()*.9);dummy.updateMatrix();treeA.setMatrixAt(count,dummy.matrix);
    dummy.position.y=y+12;dummy.scale.setScalar(.65+rng()*.75);dummy.updateMatrix();treeB.setMatrixAt(count,dummy.matrix);count++;
  }
  treeA.count=treeB.count=count;treeA.instanceMatrix.needsUpdate=true;treeB.instanceMatrix.needsUpdate=true;root.add(treeA,treeB);

  const buildingColliders=[];
  for(const poi of pois){
    const x=poi.center.x,z=poi.center.z,p=toWorld(x,z),baseY=terrainHeight(x,z);
    const marker=new THREE.Mesh(new THREE.CylinderGeometry(3,3,1.2,12),mats.highlight);marker.position.set(p.x,baseY+.6,p.z);root.add(marker);
    addLandmark(root,poi,p,baseY,mats);
    const type=poi.poi_type;
    const count=type==='urban_city'?17:(type==='industrial_logistics'||type==='airport'?9:(type==='agricultural'||type==='coastal_village'?7:4));
    for(let i=0;i<count;i++){
      const angle=(i/count)*Math.PI*2 + (poi.id.charCodeAt(5)||0)*.08;
      const radius=(type==='urban_city'?95:65)+((i%3)*22);
      const bx=x+Math.cos(angle)*radius,bz=z+Math.sin(angle)*radius;
      const bp=toWorld(bx,bz),h=terrainHeight(bx,bz);
      const w=type==='industrial_logistics'||type==='airport'?34:15+(i%3)*4;
      const d=type==='industrial_logistics'||type==='airport'?25:13+(i%2)*4;
      const bh=type==='urban_city'?12+(i%4)*4:(type==='industrial_logistics'||type==='airport'?9:6+(i%2)*2);
      const body=new THREE.Mesh(new THREE.BoxGeometry(w,bh,d),type.includes('industrial')||type==='airport'?mats.industrial:mats.concrete);
      body.position.set(bp.x,h+bh/2,bp.z);body.castShadow=true;body.receiveShadow=true;root.add(body);
      if(!['airport','industrial_logistics','energy_utility'].includes(type)){
        const roof=new THREE.Mesh(new THREE.ConeGeometry(Math.max(w,d)*.78,Math.max(3,bh*.34),4),mats.roof);roof.position.set(bp.x,h+bh+Math.max(1,bh*.17),bp.z);roof.rotation.y=Math.PI/4;root.add(roof);
      }
      buildingColliders.push({x:bp.x,z:bp.z,w:w+2,d:d+2});
    }
    if(type==='airport'){
      const runway=new THREE.Mesh(new THREE.BoxGeometry(70,.22,1500),mats.road);runway.position.set(p.x,baseY+.18,p.z);root.add(runway);
      for(let i=-8;i<=8;i++){const stripe=new THREE.Mesh(new THREE.BoxGeometry(2,.25,32),mats.sand);stripe.position.set(p.x,baseY+.33,p.z+i*82);root.add(stripe)}
    }
    if(type==='river_crossing'){
      const bridge=new THREE.Mesh(new THREE.BoxGeometry(120,.9,18),mats.concrete);bridge.position.set(p.x,baseY+5,p.z);root.add(bridge);
    }
  }
  // Sector grid is a visible debug overlay, omitted from the ground surface itself.
  const gridMat=new THREE.LineBasicMaterial({color:0xd1d4bd,transparent:true,opacity:.12});
  for(let i=0;i<=10;i++){
    const g1=new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(-5000,.7,5000-i*1000),new THREE.Vector3(5000,.7,5000-i*1000)]);
    const g2=new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(-5000+i*1000,.7,5000),new THREE.Vector3(-5000+i*1000,.7,-5000)]);
    root.add(new THREE.Line(g1,gridMat),new THREE.Line(g2,gridMat));
  }
  scene.add(root);
  return {root,terrainHeight,buildingColliders,poiById,sectors,manifest};
}

function addRibbon(root,points,halfWidth,material,yOffset,heightAt,toWorld){
  const verts=[],inds=[];const dense=[];
  for(let s=0;s<points.length-1;s++)for(let j=0;j<12;j++){const t=j/12,a=points[s],b=points[s+1];dense.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]);}
  dense.push(points.at(-1));
  for(let i=0;i<dense.length;i++){
    const [x,z]=dense[i],prev=dense[Math.max(0,i-1)],next=dense[Math.min(dense.length-1,i+1)],dx=next[0]-prev[0],dz=next[1]-prev[1],len=Math.hypot(dx,dz)||1;
    const nx=-dz/len*halfWidth,nz=dx/len*halfWidth;
    for(const sign of [-1,1]){const xx=x+nx*sign,zz=z+nz*sign,p=toWorld(xx,zz);verts.push(p.x,heightAt(xx,zz)+yOffset,p.z);}
    if(i<dense.length-1){const k=i*2;inds.push(k,k+1,k+2,k+1,k+3,k+2);}
  }
  const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(verts,3));geo.setIndex(inds);geo.computeVertexNormals();const mesh=new THREE.Mesh(geo,material);mesh.receiveShadow=true;root.add(mesh);
}
function addLandmark(root,poi,p,y,m){
  const g=new THREE.Group();g.position.set(p.x,y,p.z);root.add(g);
  const box=(w,h,d,x,y0,z,mat)=>{const o=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat);o.position.set(x,y0,z);g.add(o);};
  if(poi.poi_type==='coastal_village'){
    const tower=new THREE.Mesh(new THREE.CylinderGeometry(7,10,48,10),m.concrete);tower.position.y=24;g.add(tower);const cap=new THREE.Mesh(new THREE.ConeGeometry(11,12,10),m.roof);cap.position.y=54;g.add(cap);
  }else if(poi.poi_type==='agricultural'){
    for(const x of [-25,25]){const s=new THREE.Mesh(new THREE.CylinderGeometry(12,12,32,16),m.industrial);s.position.set(x,16,0);g.add(s);const roof=new THREE.Mesh(new THREE.ConeGeometry(12,9,16),m.roof);roof.position.set(x,36,0);g.add(roof)}
  }else if(poi.poi_type==='communications_highland'){
    for(let i=0;i<3;i++)box(.6,48-i*5,.6,0,24-i*2,0,m.industrial);
  }else if(poi.poi_type==='airport'){
    box(80,8,45,0,4,80,m.glass);
  }else if(poi.poi_type==='river_crossing'){
    box(130,2,18,0,7,0,m.concrete);
  }else if(poi.poi_type==='quarry'){
    for(let i=0;i<4;i++){const rock=new THREE.Mesh(new THREE.DodecahedronGeometry(22+i*4,0),m.concrete);rock.position.set((i-1.5)*26,12,20);g.add(rock)}
  }
}
function seeded(seed){let x=seed>>>0;return()=>{x=(x*1664525+1013904223)>>>0;return x/4294967296;};}
