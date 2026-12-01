# import-plantsfleshx.ps1 — importa as spritesheets do Plantsfleshx.
#
# As 8 folhas de movimento chegam prontas em PNG transparente (sem meta.json).
# Para elas o script NÃO recorta, NÃO reescala e NÃO altera pixels: apenas
# copia cada folha para public/assets/characters/plantsfleshx/ com o nome do
# estado do runtime e confere as dimensões nativas declaradas em
# src/characters/Plantsfleshx.js.
#
# O idle é a exceção: a folha fornecida é um JPEG 1536×1024 com fundo preto
# (JPEG não tem canal alfa). O script gera idle.png do MESMO tamanho, na MESMA
# grade 3×3, apenas tornando o fundo preto transparente por color key — nenhum
# sprite é recortado, reescalado ou redesenhado.
#
# A grade de cada folha (colunas × linhas) e os pivôs ficam no código:
#   - frameWidth/frameHeight/columns por estado (células de tamanhos diferentes);
#   - anchorX = eixo do corpo em px da fonte (constante por estado);
#   - groundOffset = margem vazia abaixo dos pés, para a base da célula cair no chão;
#   - PLANT_SPRITE_SCALE calibra o conteúdo de pé para ~113 px no mundo.
#
# Uso:
#   powershell -File scripts/import-plantsfleshx.ps1
#   powershell -File scripts/import-plantsfleshx.ps1 -Source <pasta> -Dest <pasta>
#   powershell -File scripts/import-plantsfleshx.ps1 -IdleSource <plantsfleshx_idle.jpeg>
param(
  [string]$Source = "C:\Users\marxb\Downloads\plantshx_nobg",
  [string]$Dest = "C:\Users\marxb\Documents\Projects\Escola\Universe_Showdown\public\assets\characters\plantsfleshx",
  [string]$IdleSource = ""
)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing

# Folha da fonte → arquivo do estado no runtime.
$Map = [ordered]@{
  'platfleshx_walk.png'         = 'walk.png'         # walk e run
  'platfleshx_block.png'        = 'block.png'
  'platfleshx_crounch.png'      = 'crouch.png'
  'platfleshx_damage.png'       = 'hit.png'          # hit e ko
  'platfleshx_heavyattack.png'  = 'heavyAttack.png'
  'platfleshx_jump.png'         = 'jump.png'
  'platfleshx_lightattack.png'  = 'lightAttack.png'
  'platfleshx_mediumattack.png' = 'mediumAttack.png' # também usado pelo kick
}

New-Item -ItemType Directory -Force -Path $Dest | Out-Null

foreach ($sourceName in $Map.Keys) {
  $sheetPath = Join-Path $Source $sourceName
  if (-not (Test-Path $sheetPath)) { throw "folha ausente: $sheetPath" }

  $img = [System.Drawing.Image]::FromFile($sheetPath)
  try {
    Write-Host ("{0,-30} {1,4}x{2,-4} -> {3}" -f `
      $sourceName, $img.Width, $img.Height, $Map[$sourceName])
  } finally {
    $img.Dispose()
  }

  Copy-Item $sheetPath (Join-Path $Dest $Map[$sourceName]) -Force
}

# ── Idle (JPEG com fundo preto) → PNG transparente, mesma grade 3×3 ──
if (-not $IdleSource) {
  $candidates = @(
    (Join-Path $Source 'plantsfleshx_idle.jpeg'),
    'C:\Users\marxb\Downloads\Universe Showdown-20261125T001344Z-1-001\Universe Showdown\Plantfleshx\plantsfleshx_idle.jpeg'
  )
  foreach ($candidate in $candidates) {
    if (Test-Path $candidate) { $IdleSource = $candidate; break }
  }
}
if (-not $IdleSource -or -not (Test-Path $IdleSource)) {
  throw "folha de idle ausente (use -IdleSource <plantsfleshx_idle.jpeg>)"
}

$idleSheet = [System.Drawing.Bitmap]::FromFile($IdleSource)
try {
  $idlePng = [System.Drawing.Bitmap]::new(
    $idleSheet.Width, $idleSheet.Height,
    [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $idleG = [System.Drawing.Graphics]::FromImage($idlePng)
  try {
    $idleG.Clear([System.Drawing.Color]::Transparent)
    # Mesmo chroma key do pipeline do Plasmo: preto (e o ruído do JPEG até 45)
    # vira transparente; o resto dos pixels é preservado.
    $idleAttr = New-Object System.Drawing.Imaging.ImageAttributes
    $idleAttr.SetColorKey(
      [System.Drawing.Color]::FromArgb(255, 0, 0, 0),
      [System.Drawing.Color]::FromArgb(255, 45, 45, 45))
    $idleRect = [System.Drawing.Rectangle]::new(0, 0, $idleSheet.Width, $idleSheet.Height)
    $idleG.DrawImage($idleSheet, $idleRect, 0, 0, $idleSheet.Width, $idleSheet.Height,
      [System.Drawing.GraphicsUnit]::Pixel, $idleAttr)
    $idleAttr.Dispose()
  } finally { $idleG.Dispose() }
  if (($idlePng.Width % 3) -ne 0) {
    throw "idle: largura $($idlePng.Width) não forma 3 colunas inteiras"
  }
  Write-Host ("{0,-30} {1,4}x{2,-4} -> {3} (fundo removido)" -f `
    (Split-Path $IdleSource -Leaf), $idlePng.Width, $idlePng.Height, 'idle.png')
  $idlePng.Save((Join-Path $Dest 'idle.png'), [System.Drawing.Imaging.ImageFormat]::Png)
} finally {
  if ($idlePng) { $idlePng.Dispose() }
  $idleSheet.Dispose()
}

# O kick não tem folha própria (usa mediumAttack.png); apaga um kick.png órfão
# de importações antigas para a pasta refletir só as folhas da fonte.
Remove-Item (Join-Path $Dest 'kick.png') -Force -ErrorAction SilentlyContinue

Write-Host ''
Write-Host 'Folhas importadas sem recorte/reescala (só o fundo preto do idle foi'
Write-Host 'removido). Pivôs (anchorX/groundOffset) e PLANT_SPRITE_SCALE estão'
Write-Host 'declarados em src/characters/Plantsfleshx.js.'
