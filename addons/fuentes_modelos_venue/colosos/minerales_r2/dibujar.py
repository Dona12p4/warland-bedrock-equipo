"""Iconos propios de 16 × 16. La transparencia define la silueta incluso en el hotbar."""
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent
GEO = dict(o='242e31', d='384949', m='55695b', g='78916a', l='a5c18c', h='dce2ae',
           v='533b6e', p='9667c2', a='d8adec', w='f3e6fa')
CHITIN = dict(o='382b32', d='643b34', m='8c5037', g='af6638', l='d78a48', h='f3ba71',
              v='aa482c', p='dc6a31', a='ffa13e', w='ffe897')

def icon(name, palette, rows):
    assert len(rows) == 16 and all(len(r) <= 16 for r in rows), name
    im = Image.new('RGBA', (16, 16))
    for y, row in enumerate(rows):
        for x, key in enumerate(row):
            if key != '.':
                im.putpixel((x, y), tuple(bytes.fromhex(palette[key]+'ff')))
    im.save(ROOT / (name + '.png'))

# Geoda vitrificada: lasca de vidrio, fina, facetada y translúcida en su dibujo.
icon('vitrified_geode', GEO, [
 '', '..........ooo', '........oollho', '......oolhhlgo',
 '.....olhhllgdo','....olhlggggmo','...olhlggllgmo','..olhlgllggmdo',
 '..olgggggmmdoo','..ogggmmmdodmo','...ommmmdo.omdo','....odddo...odo',
 '.....ooo.....oo','','','',
])
# Placa templada: escudo bajo con tres láminas anchas, borde segmentado y punta corta.
icon('tempered_chitin', CHITIN, [
 '', '.....oooooo','...oodmggmdoo','..omlhhhllgmdo',
 '.odhhllgggggmdo','.omgmmdddddggdo','..ohllllggmddo','..omggmdddgmdo',
 '...odhlggmmdo','...omggmdmdo','....odlllmo','.....omgdo',
 '......odo','.......o','','',
])
# Mezcla para alto horno: roca en terrones, con puntas de amatista todavía reconocibles.
icon('raw_resonant_geode_alloy', GEO, [
 '','.........oo','........opao','....oo..opao','...owpoovpao',
 '...oapvoplvooo','..oolpvomgvhlgo','..olhgvdlglgmoo',
 '.olggmdggmmdlo','.ogmddolhggmlo','..odoolgmmmdlo',
 '.oolhgggmdodmo','.ogggmmdoomdo','..odddoo.ooo','...ooo','',
])
# Quitina sin templar: escamas trituradas y polvo de blaze suelto entre las pilas.
icon('raw_tempered_chitin_alloy', CHITIN, [
 '','.....oo','....ohgo...oo','...olmgdo.owo',
 '..oggddoo..oo','...oodo..ooo','..oo..ooohgmo',
 '.ohgoowapmmmdo','.ogdodapagddo','..oomlwvvpao.oo',
 '..oglhgaappoowo','..oggddvawmdooo','..odoogmddoo',
 '.owoo.ooo..opo','..oo........o','',
])
