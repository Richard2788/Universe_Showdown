# import-sable.ps1 — importa as spritesheets TRANSPARENTES da Sable COMO ESTÃO.
#
# A arte da personagem chega pronta (uma folha PNG por estado + meta.json com
# frames/frame_w/frame_h). Este script NÃO recorta, NÃO reescala e NÃO altera
# pixels: apenas copia cada folha para public/assets/characters/sable/ com o
# nome do estado do runtime e confere a grade contra a meta.json.
#
# Pivôs e escala ficam em src/characters/Sable.js:
#   - frameWidth/frameHeight/columns por estado (células de tamanhos diferentes);
#   - anchorX = eixo do corpo em px da fonte (constante por estado);
#   - SABLE_SPRITE_SCALE = 96 / altura de pé do idle (paridade com o Plasmo).
#
# Uso:
#   powershell -File scripts/import-sable.ps1
#   powershell -File scripts/import-sable.ps1 -Source <pasta> -Dest <pasta>
param(
  [string]$Source = "C:\Users\marxb\Downloads\spritesheets_lutadora_transparentes\spritesheets_transparentes",
  [string]$Dest = "C:\Users\marxb\Documents\Projects\Escola\Universe_Showdown\public\assets\characters\sable"
)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing

# Folha da fonte → arquivo do estado no runtime.
$Map = [ordered]@{
  idle            = 'idle.png'
  caminhando      = 'walk.png'
  correndo        = 'run.png'
  pulo            = 'jump.png'
  agachando       = 'crouch.png'
  bloqueio        = 'block.png'
  dano            = 'hit.png'
  soco_fraco      = 'lightAttack.png'
  soco_medio      = 'mediumAttack.png'
  soco_forte      = 'heavyAttack.png'
  levantando      = 'rise.png'
  caminhando_tras = 'walkBack.png'
}

$metaPath = Join-Path $Source 'meta.json'
if (-not (Test-Path $metaPath)) { throw "meta.json não encontrada em $Source" }
$meta = Get-Content $metaPath -Raw | ConvertFrom-Json
New-Item -ItemType Directory -Force -Path $Dest | Out-Null

foreach ($sourceName in $Map.Keys) {
  $stateMeta = $meta.$sourceName
  if (-not $stateMeta) { throw "meta.json sem estado $sourceName" }
  $sheetPath = Join-Path $Source "$sourceName.png"
  if (-not (Test-Path $sheetPath)) { throw "folha ausente: $sheetPath" }

  $img = [System.Drawing.Image]::FromFile($sheetPath)
  try {
    $expectedW = $stateMeta.frames * $stateMeta.frame_w
    if ($img.Width -ne $expectedW -or $img.Height -ne $stateMeta.frame_h) {
      throw ("{0}: folha {1}x{2} ≠ meta {3}x{4}" -f `
        $sourceName, $img.Width, $img.Height, $expectedW, $stateMeta.frame_h)
    }
    Write-Host ("{0,-15} {1,4}x{2,-4} {3} frames de {4}x{5} -> {6}" -f `
      $sourceName, $img.Width, $img.Height, $stateMeta.frames, `
      $stateMeta.frame_w, $stateMeta.frame_h, $Map[$sourceName])
  } finally {
    $img.Dispose()
  }

  Copy-Item $sheetPath (Join-Path $Dest $Map[$sourceName]) -Force
}

# O kick não tem folha própria (usa heavyAttack.png); apaga um kick.png órfão
# de importações antigas para a pasta refletir só as folhas da fonte.
Remove-Item (Join-Path $Dest 'kick.png') -Force -ErrorAction SilentlyContinue

Write-Host ''
Write-Host 'Folhas importadas sem edição. Pivôs (anchorX) e SABLE_SPRITE_SCALE'
Write-Host 'estão declarados em src/characters/Sable.js.'
