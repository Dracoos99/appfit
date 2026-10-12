"""Standard recipes of curated/dishes.csv and dish_items.csv (docs/04, phase 6).

The values per 100 g are calculated over the final cooked weight from the raw grams of
TPCA ingredients. Nothing is estimated: a value that any ingredient lacks stays missing
in the recipe, as in the app's own recipes (decision F6-1).
"""

from pipeline.curated import Dish, DishItem, Serving
from pipeline.records import NUTRITION_COLUMNS, Food

RECIPE_VERSION = "Recetas estándar de AppFit"


def build_dishes(
    dishes: list[Dish], items: list[DishItem], foods: list[Food]
) -> tuple[list[Food], list[tuple[str, str, float]], list[Serving]]:
    """The recipes as catalog foods, their ingredients and their «1 porción» serving."""
    by_id = {food.source_id: food for food in foods}
    recipes = []
    recipe_items = []
    servings = []
    for dish in dishes:
        ingredients = [item for item in items if item.dish_id == dish.dish_id]
        values = {}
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
            values[column] = None if total is None else total * 100 / dish.final_cooked_grams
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
                },
                **values,
            )
        )
        recipe_items += [(item.dish_id, item.ingredient_source_id, item.grams_raw) for item in ingredients]
        servings.append(
            Serving(dish.dish_id, "1 porción", dish.final_cooked_grams / dish.servings, True, dish.source)
        )
    return recipes, recipe_items, servings
