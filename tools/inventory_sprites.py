"""Inventory preview layers for the journal and the withdrawal form."""

# Only these 16px-wide textures use vertical strips in the linked Bedrock
# client. Avoid applying the crop to square 32px spawn eggs or model atlases.
INVENTORY_STRIPS = (
    'bubble_column_up_top_a', 'copper_lantern', 'exposed_copper_lantern',
    'fire_0', 'huge_fungus/crimson_log_side', 'huge_fungus/warped_stem_side',
    'lantern', 'lava_still', 'magma', 'oxidized_copper_lantern', 'portal',
    'prismarine_rough', 'sculk', 'sculk_vein', 'sea_lantern', 'seagrass',
    'soul_fire_0', 'soul_lantern', 'water_still_grey', 'weathered_copper_lantern',
)
BANNER_GLYPH = 'textures/ui/loom_banner_empty'

def inventory_sprite(withdrawal):
    """Shared icon layers for the inspector and both cash withdrawal sizes."""
    source, collection = (('#custom_text', 'custom_form') if withdrawal
                          else ('#form_button_texture', 'form_buttons'))
    def binding(name, target):
        return dict(binding_type='collection', binding_collection_name=collection,
                    binding_name=name, binding_name_override=target)

    def layer(name, visible, **extra):
        plate = name == 'paper'
        dynamic = [binding(source, '#item_path' if plate else '#texture')]
        if not withdrawal and not plate:
            dynamic.append(binding('#form_button_texture_file_system', '#texture_file_system'))
        dynamic.append(dict(binding_type='view', source_property_name=visible,
                            target_property_name='#visible'))
        node = dict(type='image', anchor_from='center', anchor_to='center',
                    size=['100%', '100%'], texture='textures/ui/warland_cajero/empty',
                    layer=1 if plate else 2, bilinear=False, keep_ratio=False,
                    bindings=dynamic)
        if withdrawal:
            node['collection_index'] = '$snapshot_index'
        node.update(extra)
        return {name: node}

    strips = '(' + ' or '.join("(#texture = 'textures/blocks/" + key + "')" for key in INVENTORY_STRIPS) + ')'
    return dict(type='panel', anchor_from='top_left', anchor_to='top_left',
                offset=[1, 1], size=[16, 16], layer=1 if withdrawal else 2,
                controls=[
                    # The neutral loom silhouette is almost invisible on brown slots.
                    layer('paper', "(#item_path = '" + BANNER_GLYPH + "')",
                          texture='textures/ui/warland_cajero/pixel', color=[.86,.86,.86], size=[10,14]),
                    layer('still', '(not ' + strips + ')'),
                    layer('frame', strips, uv=[0,0], uv_size=[16,16]),
                ])

def inventory_images(book, cash):
    """Replace the image only. Preserve the slot order, counts and selection."""
    item = next(row for row in book['inspect_slot']['controls'] if 'item' in row)
    item['item'] = inventory_sprite(False)
    cash['snapshot_sprite'] = inventory_sprite(True)
    for variant in ('withdraw', 'withdraw_compact'):
        for row in cash[variant]['controls']:
            if not next(iter(row)).startswith('snapshot_'):
                continue
            cell = next(iter(row.values()))
            panel = next(c['icon'] for c in cell['controls'] if 'icon' in c)
            image, = panel['controls']
            name, actual = next(iter(image.items()))
            if name not in ('image', 'image@warland_cash.snapshot_sprite'):
                raise ValueError('Unexpected withdrawal icon template')
            index = actual['collection_index']
            panel['controls'] = [{'image@warland_cash.snapshot_sprite': {
                'size': actual['size'], 'collection_index': index, '$snapshot_index': index,
            }}]
