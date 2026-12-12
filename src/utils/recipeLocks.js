export const REWARDED_CATEGORIES = ['festival_special', 'japanese', 'desserts'];

export const LOCK_PREMIUM_RECIPES = true;

const LOCKED_CATEGORY_SET = new Set(REWARDED_CATEGORIES);

export const categoryUnlockKey = slug => `recipe-category:${slug}`;
export const recipeUnlockKey = id => `recipe:${id}`;

export const isRewardedCategory = slug => LOCKED_CATEGORY_SET.has(slug);

export const isCategoryLocked = (slug, isUnlocked) =>
  LOCKED_CATEGORY_SET.has(slug) && !isUnlocked(categoryUnlockKey(slug));

export const getRecipeLockKeys = (recipe, isUnlocked) => {
  const keys = [];

  if (
    LOCK_PREMIUM_RECIPES &&
    recipe?.isPremium &&
    !isUnlocked(recipeUnlockKey(recipe.id))
  ) {
    keys.push(recipeUnlockKey(recipe.id));
  }

  (recipe?.meta?.categoryIds || []).forEach(slug => {
    if (isCategoryLocked(slug, isUnlocked)) {
      keys.push(categoryUnlockKey(slug));
    }
  });

  return keys;
};
