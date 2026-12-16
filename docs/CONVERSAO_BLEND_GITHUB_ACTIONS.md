# Conversão de `.blend` para `.glb` no GitHub Actions

Este repositório possui o workflow manual `.github/workflows/convert-drive-blends.yml`. Ele usa a action `bradyajohnston/setup-blender@v5` para instalar uma versão x86_64 do Blender no runner do GitHub e executa o Blender em modo sem interface.

## Pré-requisitos

1. Criar uma conta de serviço no Google Cloud com a API Google Drive habilitada.
2. Compartilhar a pasta `MODELOS 3D` do Drive com o e-mail da conta de serviço, pelo menos como leitor.
3. Cadastrar o JSON da conta de serviço como secret do repositório chamado `GOOGLE_SERVICE_ACCOUNT_JSON`.
4. Obter o ID da pasta do Drive. Ele é o trecho depois de `/folders/` no endereço da pasta.

A conta de serviço deve ter acesso apenas à pasta necessária. Nunca coloque o JSON no código ou em um commit.

## Primeiro teste

Abra **Actions → Converter modelos Blender do Google Drive → Run workflow** e informe:

- `drive_folder_id`: ID da pasta compartilhada;
- `blender_version`: `4.3`;
- `publish_to_repo`: `false`.

O resultado será disponibilizado como um artefato chamado `modelos-glb-convertidos-...`. Antes de publicar qualquer modelo, é necessário conferir a conversão, materiais, texturas e escala.

## Regra de identificação

O workflow não renomeia arquivos no Google Drive e não marca ZIPs como concluídos. A marcação ` OK` só deve ocorrer depois de os GLBs serem validados e integrados ao jogo. A cópia incorporada ao jogo deve usar `_JOGO` antes da extensão, conforme a documentação do projeto.

Arquivos grandes não são publicados automaticamente no GitHub porque o limite de arquivo do GitHub é 100 MB. Eles permanecem no artefato para revisão e posterior integração adequada.
