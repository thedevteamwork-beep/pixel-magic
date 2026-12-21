/**
 * User and web-page text goes into a prompt between `<<<LABEL_START>>>` and `<<<LABEL_END>>>` markers, which the
 * prompt calls data. A value that holds a marker could close its own box early and make what follows read as an
 * instruction, so the marker characters are taken out of every value first.
 */
export const withoutMarkers = (value: string): string =>
  value.replace(/<<<|>>>/g, "");
