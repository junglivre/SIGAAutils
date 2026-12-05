@echo off
rem =====================================================================
rem  SIGAAutils - atualiza a extensao carregada "sem compactacao".
rem
rem  Como acha a pasta da extensao, nesta ordem:
rem    1. a pasta do proprio script, se tiver manifest.json
rem    2. o caminho salvo em %LOCALAPPDATA%\SIGAAutils\caminho.txt
rem    3. o registro dos navegadores Chromium (Chrome, Brave, Edge...):
rem       extensoes descompactadas ficam em extensions.settings com
rem       location 4 e o campo path (Secure Preferences ou Preferences)
rem    4. a pasta arrastada em cima do .bat
rem
rem  Como atualiza, detectado sozinho:
rem    - pasta com .git  -> git pull
rem    - pasta sem .git  -> baixa o ZIP do GitHub e sobrescreve os arquivos
rem
rem  Uso: dois cliques. Opcional: atualizar.bat -f  (forca a atualizacao
rem  mesmo quando a versao do repositorio for igual a instalada).
rem
rem  O script se copia para a pasta temporaria antes de encostar nos arquivos, entao
rem  pode sobrescrever a si mesmo sem quebrar a execucao.
rem =====================================================================
setlocal EnableExtensions

if /i "%~f0"=="%TEMP%\sigaautils-atualizar.bat" goto :executar
if /i "%~1"=="/r" goto :executar

set "SIGAA_FORCAR="
if /i "%~1"=="-f"       set "SIGAA_FORCAR=1"
if /i "%~1"=="--forcar" set "SIGAA_FORCAR=1"
if /i "%~1"=="-force"   set "SIGAA_FORCAR=1"

set "SIGAA_ALVO=%~dp0"
if "%SIGAA_ALVO:~-1%"=="\" set "SIGAA_ALVO=%SIGAA_ALVO:~0,-1%"

rem Pasta arrastada em cima do .bat: usa ela em vez da pasta do script.
set "SIGAA_MODO=script"
if exist "%~1\manifest.json" set "SIGAA_MODO=arrastada"
if exist "%~1\manifest.json" set "SIGAA_ALVO=%~1"
if /i "%~nx1"=="manifest.json" set "SIGAA_MODO=arrastada"
if /i "%~nx1"=="manifest.json" set "SIGAA_ALVO=%~dp1"

copy /y "%~f0" "%TEMP%\sigaautils-atualizar.bat" >nul 2>&1
if errorlevel 1 (
  echo.
  echo Nao consegui copiar o script para "%TEMP%".
  echo Rode o arquivo a partir da pasta da extensao, com dois cliques.
  echo.
  pause
  exit /b 1
)

call "%TEMP%\sigaautils-atualizar.bat" /r
set "SIGAA_CODIGO=%ERRORLEVEL%"
echo.
pause
exit /b %SIGAA_CODIGO%

:executar
powershell -NoProfile -ExecutionPolicy Bypass -Command "$s = Get-Content -LiteralPath (Join-Path $env:TEMP 'sigaautils-atualizar.bat') -Raw; $i = $s.LastIndexOf('#:PS#'); & ([scriptblock]::Create($s.Substring($i + 5)))"
exit /b %ERRORLEVEL%

#:PS#
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'

$alvo   = $env:SIGAA_ALVO
$forcar = ($env:SIGAA_FORCAR -eq '1')
$modo   = $env:SIGAA_MODO

$rawVersao = 'https://raw.githubusercontent.com/zebedelu/SIGAAutils/refs/heads/master/versao.txt'
$zipUrl    = 'https://codeload.github.com/zebedelu/SIGAAutils/zip/refs/heads/master'
$pastaCfg  = Join-Path $env:LOCALAPPDATA 'SIGAAutils'
$arqSalvo  = Join-Path $pastaCfg 'caminho.txt'

function Escrever($texto, $cor) {
  if ($cor) { Write-Host $texto -ForegroundColor $cor } else { Write-Host $texto }
}

function Morrer($texto) {
  Write-Host ''
  Write-Host $texto -ForegroundColor Red
  Write-Host ''
  exit 1
}

function LerManifesto($pasta) {
  try {
    return (Get-Content -LiteralPath (Join-Path $pasta 'manifest.json') -Raw -Encoding UTF8 | ConvertFrom-Json)
  } catch {
    return $null
  }
}

function EhSigaa($pasta) {
  if (-not $pasta) { return $false }
  if (-not (Test-Path -LiteralPath $pasta)) { return $false }
  if (-not (Test-Path -LiteralPath (Join-Path $pasta 'manifest.json'))) { return $false }
  $m = LerManifesto $pasta
  if (-not $m -or -not $m.name) { return $false }
  return ([string]$m.name -match 'SIGAA')
}

function VersaoDe($pasta) {
  $m = LerManifesto $pasta
  if ($m -and $m.version) { return [string]$m.version }
  return $null
}

# Navegadores Chromium conhecidos. O registro da extensao descompactada fica
# em User Data\<perfil>\Secure Preferences (as vezes Preferences), com
# location 4 e o campo path. O nome da extensao nao esta no registro, entao a
# identificacao e pelo manifest.json da pasta apontada.
$bases = @(
  'Google\Chrome\User Data',
  'Google\Chrome Beta\User Data',
  'Google\Chrome Dev\User Data',
  'Google\Chrome SxS\User Data',
  'Chromium\User Data',
  'BraveSoftware\Brave-Browser\User Data',
  'Microsoft\Edge\User Data',
  'Vivaldi\User Data',
  'Opera Software\Opera Stable',
  'Opera Software\Opera GX Stable'
)

function ProcurarNoNavegador {
  $achados = @()
  foreach ($base in $bases) {
    $raiz = Join-Path $env:LOCALAPPDATA $base
    if (-not (Test-Path -LiteralPath $raiz)) { continue }
    $perfis = @($raiz)
    $perfis += @(Get-ChildItem -LiteralPath $raiz -Directory -ErrorAction SilentlyContinue | ForEach-Object { $_.FullName })
    foreach ($perfil in $perfis) {
      foreach ($nomeArq in @('Secure Preferences', 'Preferences')) {
        $arquivo = Join-Path $perfil $nomeArq
        if (-not (Test-Path -LiteralPath $arquivo)) { continue }
        $cru = $null
        try { $cru = Get-Content -LiteralPath $arquivo -Raw -Encoding UTF8 } catch { continue }
        # atalho: sem location 4 no texto, nao vale a pena interpretar o JSON
        if ($cru -notmatch '"location"\s*:\s*4') { continue }
        try { $json = $cru | ConvertFrom-Json } catch { continue }
        if (-not $json.extensions -or -not $json.extensions.settings) { continue }
        foreach ($prop in $json.extensions.settings.PSObject.Properties) {
          $cfg = $prop.Value
          if ($cfg.location -ne 4) { continue }
          if (-not $cfg.path) { continue }
          if (-not (EhSigaa $cfg.path)) { continue }
          if (@($achados.path) -notcontains $cfg.path) {
            $achados += [pscustomobject]@{ path = $cfg.path; onde = $base; versao = (VersaoDe $cfg.path) }
          }
        }
      }
      $achados = @($achados | Sort-Object -Property @{ Expression = { if ($_.versao) { try { [version]$_.versao } catch { [version]'0.0' } } else { [version]'0.0' } } } -Descending)
    }
  }
  return $achados
}

Write-Host ''
Escrever 'SIGAAutils - atualizacao' 'Cyan'
Write-Host ''

$origem = ''

if (EhSigaa $alvo) {
  if ($modo -eq 'arrastada') {
    $origem = 'pasta arrastada em cima do script'
  } else {
    $origem = 'pasta do proprio script'
  }
} else {
  # O script rodou de uma pasta qualquer (Downloads, Desktop): descobre o alvo.
  if (Test-Path -LiteralPath $arqSalvo) {
    $salvo = ''
    try { $salvo = (Get-Content -LiteralPath $arqSalvo -Raw -Encoding UTF8).Trim() } catch { }
    if ($salvo -and (EhSigaa $salvo)) {
      $alvo = $salvo
      $origem = 'caminho salvo da ultima vez'
    }
  }

  if (-not $origem) {
    Write-Host 'Procurando a extensao carregada nos navegadores...'
    $achados = @(ProcurarNoNavegador)

    if ($achados.Count -eq 0) {
      Morrer ('Nao achei a pasta da extensao em nenhum navegador. Abra o navegador com a extensao carregada e rode de novo, ou arraste a pasta da extensao em cima do atualizar.bat.')
    }

    if ($achados.Count -eq 1) {
      $alvo = $achados[0].path
      $origem = 'registro do navegador (' + $achados[0].onde + ')'
    } else {
      Write-Host ''
      Write-Host 'Mais de uma pasta com SIGAA encontrada:'
      for ($i = 0; $i -lt $achados.Count; $i++) {
        Write-Host ('  [' + ($i + 1) + '] v' + $achados[$i].versao + '  ' + $achados[$i].path + '  (' + $achados[$i].onde + ')')
      }
      $resposta = Read-Host 'Qual usar? (Enter = 1)'
      $escolha = 1
      if ($resposta -match '^\d+$') { $escolha = [int]$resposta }
      if ($escolha -lt 1 -or $escolha -gt $achados.Count) { $escolha = 1 }
      $alvo = $achados[$escolha - 1].path
      $origem = 'registro do navegador (' + $achados[$escolha - 1].onde + ')'
    }
  }
}

Escrever ('Pasta: ' + $alvo)
if ($origem) { Write-Host ('Achada por: ' + $origem) }
Write-Host ''

# Guarda o caminho para as proximas execucoes nao dependerem da busca.
try {
  if (-not (Test-Path -LiteralPath $pastaCfg)) { New-Item -ItemType Directory -Path $pastaCfg -Force | Out-Null }
  [IO.File]::WriteAllText($arqSalvo, $alvo, (New-Object System.Text.UTF8Encoding($false)))
} catch { }

$local = VersaoDe $alvo
Write-Host ('Versao instalada: ' + $local)

try {
  $remota = (Invoke-WebRequest -Uri $rawVersao -UseBasicParsing -TimeoutSec 30).Content.Trim()
} catch {
  Morrer ('Nao consegui consultar o GitHub. Verifique a conexao e tente de novo. Detalhe: ' + $_.Exception.Message)
}
if ($remota) { Write-Host ('Versao no repositorio: ' + $remota) }
Write-Host ''

$semNovidade = $false
if (-not $forcar -and $local -and $remota) {
  try { if ([version]$remota -le [version]$local) { $semNovidade = $true } } catch { }
}

if ($semNovidade) {
  Escrever 'Nada a fazer: voce ja esta na versao mais nova.' 'Green'
  Write-Host ''
  exit 0
}

$temGit = Test-Path -LiteralPath (Join-Path $alvo '.git')

if ($temGit) {
  $git = Get-Command git -ErrorAction SilentlyContinue
  if (-not $git) {
    Morrer 'Esta pasta e um clone do git, mas o git nao esta instalado ou nao esta no PATH. Instale o Git, ou apague a pasta .git e rode de novo para usar o ZIP.'
  }
  Escrever 'Clone do git detectado: rodando git pull...' 'Cyan'
  Write-Host ''
  & git -C $alvo pull --ff-only
  if ($LASTEXITCODE -ne 0) {
    Morrer 'O git pull falhou e nada foi sobrescrito. Veja se ha alteracoes locais (git status) ou se a conexao caiu.'
  }
} else {
  $zip = Join-Path $env:TEMP 'sigaautils-atualizar.zip'
  $tmp = Join-Path $env:TEMP 'sigaautils-atualizar-ext'
  Escrever 'Baixando a versao mais recente do GitHub...' 'Cyan'
  try {
    Invoke-WebRequest -Uri $zipUrl -OutFile $zip -UseBasicParsing -TimeoutSec 120
    if (Test-Path -LiteralPath $tmp) { Remove-Item -LiteralPath $tmp -Recurse -Force }
    Expand-Archive -LiteralPath $zip -DestinationPath $tmp -Force
  } catch {
    Morrer ('Falha no download ou na descompactacao: ' + $_.Exception.Message)
  }
  $raiz = Get-ChildItem -LiteralPath $tmp -Directory | Select-Object -First 1
  if (-not $raiz) { Morrer 'O ZIP veio vazio. Tente de novo.' }
  Escrever 'Copiando os arquivos...' 'Cyan'
  robocopy $raiz.FullName $alvo /E /NFL /NDL /NJH /NJS /NP /R:1 /W:1 | Out-Null
  if ($LASTEXITCODE -ge 8) {
    Morrer ('A copia falhou (robocopy codigo ' + $LASTEXITCODE + '). Feche o navegador e tente de novo.')
  }
  Remove-Item -LiteralPath $zip -Force -ErrorAction SilentlyContinue
  Remove-Item -LiteralPath $tmp -Recurse -Force -ErrorAction SilentlyContinue
}

$novo = VersaoDe $alvo
Write-Host ''
if ($novo -and $local -and $novo -ne $local) {
  Escrever ('Atualizado: ' + $local + ' -> ' + $novo) 'Green'
} elseif ($novo) {
  Escrever ('Pronto. Versao instalada: ' + $novo) 'Green'
} else {
  Escrever 'Pronto.' 'Green'
}

Write-Host ''
Escrever 'Ultimo passo: abra chrome://extensions no navegador onde a extensao esta instalada e clique na setinha circular (Recarregar) no cartao do SIGAA utils.' 'Yellow'
Write-Host 'Sem isso o navegador continua rodando a versao antiga que ja estava em memoria.'
Write-Host ''
exit 0
