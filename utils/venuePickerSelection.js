/**
 * 换店弹层点选：dataset 在部分机型上对中文/空值不稳定，用列表再兜底一次 name。
 */
function resolveVenuePickerSelection(e, filteredVenues) {
  const dataset = (e && e.currentTarget && e.currentTarget.dataset) || {};
  const id = (dataset.id != null ? String(dataset.id) : '').trim();
  let name = dataset.name != null ? String(dataset.name).trim() : '';
  if (!id) {
    return { id: '', name: '' };
  }
  if (!name && Array.isArray(filteredVenues)) {
    const hit = filteredVenues.find((v) => String(v.id || v._id || '').trim() === id);
    if (hit && hit.name != null) {
      name = String(hit.name).trim();
    }
  }
  return { id, name };
}

module.exports = {
  resolveVenuePickerSelection
};
