export function getSubtotalLabel(items, isGst) {
  if (!isGst || !items?.some((item) => item.priceIncludesGst)) {
    return 'Subtotal';
  }
  if (items.every((item) => item.priceIncludesGst)) {
    return 'Subtotal (incl. GST)';
  }
  return 'Subtotal (GST included where marked)';
}
