import {
  barcodeCandidates,
  canonicalBarcode,
  cleanBarcode,
  expandUpcE,
  isValidBarcode,
  isValidGtin,
  kindOfScan,
} from './barcode';

describe('isValidGtin', () => {
  it('accepts EAN-13, EAN-8 and UPC-A with a correct check digit', () => {
    expect(isValidGtin('7750182002363')).toBe(true); // Peruvian EAN-13 (prefix 775)
    expect(isValidGtin('96385074')).toBe(true); // EAN-8
    expect(isValidGtin('036000291452')).toBe(true); // UPC-A
  });

  it('rejects a wrong check digit, other lengths and non-digits', () => {
    expect(isValidGtin('7750182002364')).toBe(false);
    expect(isValidGtin('12345')).toBe(false);
    expect(isValidGtin('77501820023a3')).toBe(false);
  });
});

describe('expandUpcE', () => {
  it('expands a UPC-E code to its UPC-A form', () => {
    expect(expandUpcE('04252614')).toBe('042100005264');
    expect(expandUpcE('01234565')).toBe('012345000065');
  });

  it('returns null for something that is not UPC-E', () => {
    expect(expandUpcE('96385074')).toBeNull(); // EAN-8: number system 9
    expect(expandUpcE('0425261')).toBeNull();
  });
});

describe('cleanBarcode', () => {
  it('keeps only the digits of what was typed or read', () => {
    expect(cleanBarcode(' 775 0182 002363 ')).toBe('7750182002363');
  });
});

describe('barcodeCandidates', () => {
  it('tries a UPC-A as Open Food Facts stores it, with a leading zero', () => {
    expect(barcodeCandidates('036000291452')).toEqual(['036000291452', '0036000291452']);
  });

  it('tries an EAN-13 that starts with zero also as UPC-A', () => {
    expect(barcodeCandidates('0036000291452')).toEqual(['0036000291452', '036000291452']);
  });

  it('keeps an EAN-13 or EAN-8 as it is', () => {
    expect(barcodeCandidates('7750182002363')).toEqual(['7750182002363']);
    expect(barcodeCandidates('96385074')).toEqual(['96385074']);
  });

  it('adds the expanded forms of a UPC-E', () => {
    expect(barcodeCandidates('04252614', 'upc_e')).toEqual([
      '04252614',
      '042100005264',
      '0042100005264',
    ]);
  });

  it('drops the leading zero of a GTIN-14', () => {
    expect(barcodeCandidates('07750182002363')).toEqual(['7750182002363']);
  });
});

describe('kindOfScan', () => {
  it('keeps the kinds the scanner reads and treats anything else as typed', () => {
    expect(kindOfScan('ean13')).toBe('ean13');
    expect(kindOfScan('upc_e')).toBe('upc_e');
    expect(kindOfScan('qr')).toBe('manual');
  });
});

describe('isValidBarcode', () => {
  it('accepts a UPC-E, whose check digit is the one of its UPC-A form', () => {
    expect(isValidGtin('04252614')).toBe(false); // not a valid EAN-8
    expect(isValidBarcode('04252614')).toBe(true);
    expect(isValidBarcode('96385074')).toBe(true); // EAN-8
    expect(isValidBarcode('7750182002363')).toBe(true);
    expect(isValidBarcode('7750182002364')).toBe(false);
    expect(isValidBarcode('04252615')).toBe(false);
  });
});

describe('canonicalBarcode', () => {
  it('keeps a GTIN-14 with a leading zero as its 13 digits, as it is scanned', () => {
    expect(canonicalBarcode('00036000291452')).toBe('0036000291452');
    expect(barcodeCandidates('0036000291452')).toContain(canonicalBarcode('00036000291452'));
  });

  it('leaves the other codes as they are', () => {
    expect(canonicalBarcode('036000291452')).toBe('036000291452');
    expect(canonicalBarcode('10036000291459')).toBe('10036000291459');
    expect(canonicalBarcode('04252614')).toBe('04252614');
  });
});
