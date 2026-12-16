// Writes a page order back as short text, keeping the order and repeats, like "3, 1-2, 10-4", so the order box shows what the page buttons did.
export function pageOrderText(indexes) {
  const nums = indexes.map(i => i + 1), parts = [];
  for (let i = 0; i < nums.length; i++) {
    const step = nums[i + 1] - nums[i];
    let j = i;
    if (step === 1 || step === -1) while (j + 1 < nums.length && nums[j + 1] - nums[j] === step) j++;
    parts.push(j > i + 1 ? `${nums[i]}-${nums[j]}` : j === i + 1 ? `${nums[i]}, ${nums[j]}` : `${nums[i]}`);
    i = j;
  }
  return parts.join(', ');
}
