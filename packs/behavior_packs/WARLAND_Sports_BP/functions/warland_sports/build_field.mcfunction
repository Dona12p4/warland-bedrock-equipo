# Stand at the intended center. Clear ten blocks above the playing surface, including the goals.
fill ~-32 ~ ~-18 ~32 ~9 ~18 minecraft:air
fill ~-30 ~-1 ~-18 ~30 ~-1 ~18 warland:pitch_block
# Remove the old compact goals when rebuilding at the same center.
fill ~-16 ~ ~-4 ~-16 ~3 ~4 minecraft:air replace minecraft:white_concrete
fill ~16 ~ ~-4 ~16 ~3 ~4 minecraft:air replace minecraft:white_concrete
fill ~-17 ~ ~-4 ~-17 ~2 ~4 minecraft:air replace minecraft:white_stained_glass
fill ~17 ~ ~-4 ~17 ~2 ~4 minecraft:air replace minecraft:white_stained_glass
fill ~-29 ~-1 ~-18 ~29 ~-1 ~-18 warland:touchline_block
fill ~-29 ~-1 ~18 ~29 ~-1 ~18 warland:touchline_block
fill ~-30 ~-1 ~-18 ~-30 ~-1 ~18 warland:end_line_block
fill ~30 ~-1 ~-18 ~30 ~-1 ~18 warland:end_line_block
fill ~0 ~-1 ~-17 ~0 ~-1 ~17 warland:halfway_line_block
fill ~-29 ~-1 ~-12 ~-20 ~-1 ~12 warland:penalty_area_block
fill ~20 ~-1 ~-12 ~29 ~-1 ~12 warland:penalty_area_block
fill ~-29 ~-1 ~-8 ~-26 ~-1 ~8 warland:goal_area_block
fill ~26 ~-1 ~-8 ~29 ~-1 ~8 warland:goal_area_block
fill ~-20 ~-1 ~-12 ~-20 ~-1 ~12 warland:penalty_line_block
fill ~20 ~-1 ~-12 ~20 ~-1 ~12 warland:penalty_line_block
fill ~-29 ~-1 ~-12 ~-21 ~-1 ~-12 warland:penalty_side_line_block
fill ~-29 ~-1 ~12 ~-21 ~-1 ~12 warland:penalty_side_line_block
fill ~21 ~-1 ~-12 ~29 ~-1 ~-12 warland:penalty_side_line_block
fill ~21 ~-1 ~12 ~29 ~-1 ~12 warland:penalty_side_line_block
setblock ~-22 ~-1 ~0 warland:penalty_spot_block
setblock ~22 ~-1 ~0 warland:penalty_spot_block
setblock ~-6 ~-1 ~-2 warland:center_circle_block ["warland:ring_x"=-6,"warland:ring_z"=-2]
setblock ~-6 ~-1 ~-1 warland:center_circle_block ["warland:ring_x"=-6,"warland:ring_z"=-1]
setblock ~-6 ~-1 ~0 warland:center_circle_block ["warland:ring_x"=-6,"warland:ring_z"=0]
setblock ~-6 ~-1 ~1 warland:center_circle_block ["warland:ring_x"=-6,"warland:ring_z"=1]
setblock ~-6 ~-1 ~2 warland:center_circle_block ["warland:ring_x"=-6,"warland:ring_z"=2]
setblock ~-5 ~-1 ~-4 warland:center_circle_block ["warland:ring_x"=-5,"warland:ring_z"=-4]
setblock ~-5 ~-1 ~-3 warland:center_circle_block ["warland:ring_x"=-5,"warland:ring_z"=-3]
setblock ~-5 ~-1 ~-2 warland:center_circle_block ["warland:ring_x"=-5,"warland:ring_z"=-2]
setblock ~-5 ~-1 ~2 warland:center_circle_block ["warland:ring_x"=-5,"warland:ring_z"=2]
setblock ~-5 ~-1 ~3 warland:center_circle_block ["warland:ring_x"=-5,"warland:ring_z"=3]
setblock ~-5 ~-1 ~4 warland:center_circle_block ["warland:ring_x"=-5,"warland:ring_z"=4]
setblock ~-4 ~-1 ~-5 warland:center_circle_block ["warland:ring_x"=-4,"warland:ring_z"=-5]
setblock ~-4 ~-1 ~-4 warland:center_circle_block ["warland:ring_x"=-4,"warland:ring_z"=-4]
setblock ~-4 ~-1 ~4 warland:center_circle_block ["warland:ring_x"=-4,"warland:ring_z"=4]
setblock ~-4 ~-1 ~5 warland:center_circle_block ["warland:ring_x"=-4,"warland:ring_z"=5]
setblock ~-3 ~-1 ~-5 warland:center_circle_block ["warland:ring_x"=-3,"warland:ring_z"=-5]
setblock ~-3 ~-1 ~5 warland:center_circle_block ["warland:ring_x"=-3,"warland:ring_z"=5]
setblock ~-2 ~-1 ~-6 warland:center_circle_block ["warland:ring_x"=-2,"warland:ring_z"=-6]
setblock ~-2 ~-1 ~-5 warland:center_circle_block ["warland:ring_x"=-2,"warland:ring_z"=-5]
setblock ~-2 ~-1 ~5 warland:center_circle_block ["warland:ring_x"=-2,"warland:ring_z"=5]
setblock ~-2 ~-1 ~6 warland:center_circle_block ["warland:ring_x"=-2,"warland:ring_z"=6]
setblock ~-1 ~-1 ~-6 warland:center_circle_block ["warland:ring_x"=-1,"warland:ring_z"=-6]
setblock ~-1 ~-1 ~6 warland:center_circle_block ["warland:ring_x"=-1,"warland:ring_z"=6]
setblock ~0 ~-1 ~-6 warland:center_circle_block ["warland:ring_x"=0,"warland:ring_z"=-6]
setblock ~0 ~-1 ~6 warland:center_circle_block ["warland:ring_x"=0,"warland:ring_z"=6]
setblock ~1 ~-1 ~-6 warland:center_circle_block ["warland:ring_x"=1,"warland:ring_z"=-6]
setblock ~1 ~-1 ~6 warland:center_circle_block ["warland:ring_x"=1,"warland:ring_z"=6]
setblock ~2 ~-1 ~-6 warland:center_circle_block ["warland:ring_x"=2,"warland:ring_z"=-6]
setblock ~2 ~-1 ~-5 warland:center_circle_block ["warland:ring_x"=2,"warland:ring_z"=-5]
setblock ~2 ~-1 ~5 warland:center_circle_block ["warland:ring_x"=2,"warland:ring_z"=5]
setblock ~2 ~-1 ~6 warland:center_circle_block ["warland:ring_x"=2,"warland:ring_z"=6]
setblock ~3 ~-1 ~-5 warland:center_circle_block ["warland:ring_x"=3,"warland:ring_z"=-5]
setblock ~3 ~-1 ~5 warland:center_circle_block ["warland:ring_x"=3,"warland:ring_z"=5]
setblock ~4 ~-1 ~-5 warland:center_circle_block ["warland:ring_x"=4,"warland:ring_z"=-5]
setblock ~4 ~-1 ~-4 warland:center_circle_block ["warland:ring_x"=4,"warland:ring_z"=-4]
setblock ~4 ~-1 ~4 warland:center_circle_block ["warland:ring_x"=4,"warland:ring_z"=4]
setblock ~4 ~-1 ~5 warland:center_circle_block ["warland:ring_x"=4,"warland:ring_z"=5]
setblock ~5 ~-1 ~-4 warland:center_circle_block ["warland:ring_x"=5,"warland:ring_z"=-4]
setblock ~5 ~-1 ~-3 warland:center_circle_block ["warland:ring_x"=5,"warland:ring_z"=-3]
setblock ~5 ~-1 ~-2 warland:center_circle_block ["warland:ring_x"=5,"warland:ring_z"=-2]
setblock ~5 ~-1 ~2 warland:center_circle_block ["warland:ring_x"=5,"warland:ring_z"=2]
setblock ~5 ~-1 ~3 warland:center_circle_block ["warland:ring_x"=5,"warland:ring_z"=3]
setblock ~5 ~-1 ~4 warland:center_circle_block ["warland:ring_x"=5,"warland:ring_z"=4]
setblock ~6 ~-1 ~-2 warland:center_circle_block ["warland:ring_x"=6,"warland:ring_z"=-2]
setblock ~6 ~-1 ~-1 warland:center_circle_block ["warland:ring_x"=6,"warland:ring_z"=-1]
setblock ~6 ~-1 ~0 warland:center_circle_block ["warland:ring_x"=6,"warland:ring_z"=0]
setblock ~6 ~-1 ~1 warland:center_circle_block ["warland:ring_x"=6,"warland:ring_z"=1]
setblock ~6 ~-1 ~2 warland:center_circle_block ["warland:ring_x"=6,"warland:ring_z"=2]
setblock ~0 ~-1 ~0 warland:center_spot_block
fill ~-30 ~-1 ~-7 ~-30 ~-1 ~7 warland:goal_line_block
fill ~30 ~-1 ~-7 ~30 ~-1 ~7 warland:goal_line_block
# Complete the painted junctions on the playing surface.
setblock ~0 ~-1 ~-18 warland:touchline_block ["warland:mark"="s"]
setblock ~-30 ~-1 ~-18 warland:corner_mark_block ["warland:mark"="se"]
setblock ~-20 ~-1 ~-12 warland:penalty_line_block ["warland:mark"="sw"]
setblock ~-30 ~-1 ~-12 warland:end_line_block ["warland:mark"="e"]
setblock ~-30 ~-1 ~-8 warland:end_line_block ["warland:mark"="e"]
setblock ~-26 ~-1 ~-8 warland:goal_area_block ["warland:mark"="sw"]
fill ~-29 ~-1 ~-8 ~-27 ~-1 ~-8 warland:goal_area_block ["warland:mark"="ew"]
setblock ~30 ~-1 ~-18 warland:corner_mark_block ["warland:mark"="sw"]
setblock ~20 ~-1 ~-12 warland:penalty_line_block ["warland:mark"="se"]
setblock ~30 ~-1 ~-12 warland:end_line_block ["warland:mark"="w"]
setblock ~30 ~-1 ~-8 warland:end_line_block ["warland:mark"="w"]
setblock ~26 ~-1 ~-8 warland:goal_area_block ["warland:mark"="se"]
fill ~27 ~-1 ~-8 ~29 ~-1 ~-8 warland:goal_area_block ["warland:mark"="ew"]
setblock ~0 ~-1 ~18 warland:touchline_block ["warland:mark"="n"]
setblock ~-30 ~-1 ~18 warland:corner_mark_block ["warland:mark"="ne"]
setblock ~-20 ~-1 ~12 warland:penalty_line_block ["warland:mark"="nw"]
setblock ~-30 ~-1 ~12 warland:end_line_block ["warland:mark"="e"]
setblock ~-30 ~-1 ~8 warland:end_line_block ["warland:mark"="e"]
setblock ~-26 ~-1 ~8 warland:goal_area_block ["warland:mark"="nw"]
fill ~-29 ~-1 ~8 ~-27 ~-1 ~8 warland:goal_area_block ["warland:mark"="ew"]
setblock ~30 ~-1 ~18 warland:corner_mark_block ["warland:mark"="nw"]
setblock ~20 ~-1 ~12 warland:penalty_line_block ["warland:mark"="ne"]
setblock ~30 ~-1 ~12 warland:end_line_block ["warland:mark"="w"]
setblock ~30 ~-1 ~8 warland:end_line_block ["warland:mark"="w"]
setblock ~26 ~-1 ~8 warland:goal_area_block ["warland:mark"="ne"]
fill ~27 ~-1 ~8 ~29 ~-1 ~8 warland:goal_area_block ["warland:mark"="ew"]
fill ~-26 ~-1 ~-7 ~-26 ~-1 ~7 warland:goal_area_block ["warland:mark"="ns"]
fill ~26 ~-1 ~-7 ~26 ~-1 ~7 warland:goal_area_block ["warland:mark"="ns"]
fill ~-31 ~ ~-8 ~-31 ~3 ~-8 minecraft:white_concrete
fill ~-31 ~ ~8 ~-31 ~3 ~8 minecraft:white_concrete
fill ~-31 ~3 ~-8 ~-31 ~3 ~8 minecraft:white_concrete
fill ~31 ~ ~-8 ~31 ~3 ~-8 minecraft:white_concrete
fill ~31 ~ ~8 ~31 ~3 ~8 minecraft:white_concrete
fill ~31 ~3 ~-8 ~31 ~3 ~8 minecraft:white_concrete
fill ~-32 ~ ~-8 ~-32 ~2 ~8 minecraft:white_stained_glass
fill ~32 ~ ~-8 ~32 ~2 ~8 minecraft:white_stained_glass
scriptevent warland:register_field now
say Cancha Warland Sports lista. Usa /function warland_sports/help para ver los controles.
