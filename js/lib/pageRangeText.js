// Writes zero-based page indexes back as the short text people type, like "1-3, 5, 8", so ticking pages fills the Pages box.
export function pageRangeText(indexes) {
  const nums = [...new Set(indexes)].sort((a, b) => a - b).map(i => i + 1), parts = [];
  for (let i = 0; i < nums.length; i++) {
    let j = i;
    while (j + 1 < nums.length && nums[j + 1] === nums[j] + 1) j++;
    parts.push(j > i + 1 ? `${nums[i]}-${nums[j]}` : j === i + 1 ? `${nums[i]}, ${nums[j]}` : `${nums[i]}`);
    i = j;
  }
  return parts.join(', ');
}
