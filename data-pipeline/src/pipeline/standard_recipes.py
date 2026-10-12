"""Standard recipes of curated/dishes.csv and dish_items.csv (docs/04, phase 6).

The values per 100 g are calculated over the final cooked weight from the raw grams of
TPCA ingredients. Nothing is estimated: a value that any ingredient lacks stays missing
in the recipe, as in the app's own recipes (decision F6-1), and so does a nutrient the
source leaves without amount (salt «con moderación» leaves the sodium unknown).
"""

from pipeline.curated import Dish, DishItem, Serving
from pipeline.records import NUTRITION_COLUMNS, Food
from pipeline.usda import USDA_SOURCE

RECIPE_VERSION = "Recetas estándar de AppFit"


def build_dishes(
    dishes: list[Dish], items: list[DishItem], foods: list[Food]
) -> tuple[list[Food], list[tuple[str, str, float]], list[Serving]]:
    """The recipes as catalog foods, their ingredients and their «1 porción» serving."""
    by_id = {food.source_id: food for food in foods}
    # Each member of a group of variants lists the whole group, the base one first.
    groups: dict[str, list[dict]] = {}
    for dish in sorted(dishes, key=lambda d: d.variant_of is not None):
        groups.setdefault(dish.variant_or_self, []).append(
            {"source_id": dish.dish_id, "label": dish.variant_label}
        )
    recipes = []
    recipe_items = []
    servings = []
    for dish in dishes:
        ingredients = [item for item in items if item.dish_id == dish.dish_id]
        values = {}
        # A value an ingredient got from USDA (phase 6) is noted in the recipe too.
        completed: dict[str, dict] = {}
        for column in NUTRITION_COLUMNS:
            total = 0.0
            for item in ingredients:
                ingredient = by_id[item.ingredient_source_id]
                if ingredient.basis != "100g":
                    raise ValueError(
                        f"{dish.dish_id}: {item.ingredient_source_id} is per 100 ml; "
                        "grams_raw needs a food per 100 g"
                    )
                value = getattr(ingredient, column)
                if value is None:
                    total = None
                    break
                total += value * item.grams_raw / 100
            if column in dish.missing_nutrients:
                total = None
            values[column] = None if total is None else total * 100 / dish.final_cooked_grams
            from_usda = [
                item.ingredient_source_id
                for item in ingredients
                if column in ((by_id[item.ingredient_source_id].provenance or {}).get("completed") or {})
            ]
            if values[column] is not None and from_usda:
                completed[column] = {"source": USDA_SOURCE, "ingredients": from_usda}
        recipes.append(
            Food(
                source="curated",
                source_id=dish.dish_id,
                source_version=RECIPE_VERSION,
                kind="dish",
                name=dish.name,
                group_code=None,
                basis="100g",
                quality="recipe",
                related_source_id=dish.related_source_id,
                provenance={
                    "recipe_source": dish.source,
                    "servings": dish.servings,
                    "final_cooked_grams": dish.final_cooked_grams,
                    **({"missing": list(dish.missing_nutrients)} if dish.missing_nutrients else {}),
                    **(
                        {"variants": groups[dish.variant_or_self]}
                        if len(groups[dish.variant_or_self]) > 1
                        else {}
                    ),
                    **({"variant_of": dish.variant_of} if dish.variant_of else {}),
                    **({"completed": completed} if completed else {}),
                },
                **values,
            )
        )
        recipe_items += [(item.dish_id, item.ingredient_source_id, item.grams_raw) for item in ingredients]
        servings.append(
            Serving(dish.dish_id, "1 porción", dish.final_cooked_grams / dish.servings, True, dish.source)
        )
    return recipes, recipe_items, servings
