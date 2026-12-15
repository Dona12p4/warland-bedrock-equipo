// Only the eat/drink action. Block/entity interactions and block placement
// still pass through the region rules. Chorus fruit can escape sealed areas.
// Vanilla food often has no script food component in Bedrock 26.70.
// Explicit consumables avoid classifying a placeable item as a meal.
const meals=new Set((
    'apple golden_apple enchanted_golden_apple bread mushroom_stew beetroot_soup rabbit_stew suspicious_stew '+
    'beef cooked_beef chicken cooked_chicken porkchop cooked_porkchop rabbit cooked_rabbit mutton cooked_mutton '+
    'cod cooked_cod salmon cooked_salmon tropical_fish pufferfish fish cooked_fish clownfish '+
    'carrot golden_carrot potato baked_potato poisonous_potato beetroot melon_slice sweet_berries glow_berries '+
    'cookie pumpkin_pie dried_kelp rotten_flesh spider_eye milk_bucket honey_bottle'
).split(' ').map(id=>'minecraft:'+id));
export function protectedMeal(stack) {
    return meals.has(stack?.typeId);
}
// Aimed use over a plain surface should still allow eating. Never delegate
// interactions with doors, buttons, crops, pots, composters or containers.
const ground=/^minecraft:(?:(?:grass_block|grass|dirt|coarse_dirt|stone|stone_bricks|cobblestone|deepslate|sand|gravel|netherrack|end_stone|smooth_quartz|calcite)|[a-z_]+_(?:planks|wool|concrete|terracotta|stairs|slab))$/;
export function mealOverGround(e) {
    return ground.test(e.block?.typeId)&&!/(?:berries|potato|carrot|seeds|kelp)$/.test(e.itemStack?.typeId)&&protectedMeal(e.itemStack);
}
