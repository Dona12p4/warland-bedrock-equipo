"""Cross-check the native Venue encounter signals against their client assets."""
import json
import unittest
from pathlib import Path

PACKS = Path(__file__).resolve().parents[1] / 'packs'
BP = PACKS / 'behavior_packs/WARLAND_Venue_BP'
RP = PACKS / 'resource_packs/WARLAND_Venue_RP'
KINDS = ('astral_centipede', 'geode_colossus', 'golden_owl', 'coastal_crab', 'gorilla')


def read(path):
    return json.loads(path.read_bytes())


class VenueEncounters(unittest.TestCase):
    def test_encounter_assets_and_synced_properties(self):
        animations = set()
        for folder in ('animations', 'animation_controllers'):
            for path in (RP / folder).rglob('*.json'):
                animations.update(read(path)[folder])
        effects = {read(p)['particle_effect']['description']['identifier']
                   for p in (RP / 'particles').rglob('*.json')}
        sounds = read(RP/'sounds/sound_definitions.json')['sound_definitions']
        for kind in KINDS:
            with self.subTest(kind=kind):
                actor = read(BP/'entities'/f'{kind}.json')['minecraft:entity']['description']
                view = read(RP/'entity'/f'{kind}.entity.json')['minecraft:client_entity']['description']
                self.assertEqual(actor['identifier'],view['identifier'])
                prop = 'grade_rear' if kind == 'astral_centipede' else 'reveal'
                self.assertTrue(actor['properties']['warland_venue:'+prop]['client_sync'])
                for texture in view['textures'].values():
                    self.assertTrue(any((RP/(texture+ext)).is_file() for ext in ('.png','.tga')),texture)
                for key in ('wv_entry','wv_exit','wv_reveal','duel_break','duel_rage'):
                    self.assertIn(view['animations'][key],animations)
                self.assertFalse(set(view['particle_effects'].values()) - effects)
                for event in ('entry','exit'):
                    entries = sounds[f'warland_venue.{event}_{kind}']['sounds']
                    self.assertTrue(entries)
                    for sound in entries:
                        name = sound if isinstance(sound,str) else sound['name']
                        self.assertTrue((RP/(name+'.ogg')).is_file(),name)

    def test_camera_and_journal_are_linked_to_warland(self):
        scripts = BP/'scripts/bedrock'
        camera = (scripts/'CameraOptions.js').read_text(encoding='utf-8')
        for command in ('warland:venue_camara','warland:venue_vista'):
            self.assertIn("name: '"+command+"'",camera)
        self.assertIn('registerAgenda', (scripts/'PlayerJournal.js').read_text(encoding='utf-8'))
        self.assertIn('showEquipmentHint', (scripts/'ActionBar.js').read_text(encoding='utf-8'))
        self.assertIn('previewShower', (scripts/'Presentation.js').read_text(encoding='utf-8'))
