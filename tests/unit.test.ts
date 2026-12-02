import { describe, expect, it } from 'vitest';
import { validateUploadFile } from '../src/services/firebaseService';
import {
  formatBRL,
  formatBRLNumber,
  getCurrentTimeHHMM,
  getCurrentTimestampBR,
  parseCurrencyInput,
} from '../src/utils/formatters';

describe('Currency & Date Formatters', () => {
  it('parses Brazilian currency strings accurately', () => {
    expect(parseCurrencyInput('3.850,00')).toBe(3850);
    expect(parseCurrencyInput('1250,50')).toBe(1250.5);
    expect(parseCurrencyInput('invalido')).toBe(0);
  });

  it('formats numbers to BRL strings', () => {
    expect(formatBRL(3850)).toContain('3.850,00');
    expect(formatBRLNumber(1250.5)).toBe('1.250,50');
  });

  it('returns properly formatted timestamps', () => {
    expect(getCurrentTimeHHMM()).toMatch(/^\d{2}:\d{2}$/);
    expect(getCurrentTimestampBR()).toMatch(/^\d{2}\/\d{2}\/\d{4} \d{2}:\d{2}:\d{2}$/);
  });
});

describe('Firebase Storage File Validation', () => {
  it('accepts valid images, PDFs, and text files up to 10MB', () => {
    const img = new File(['abc'], 'fachada.png', { type: 'image/png' });
    const pdf = new File(['%PDF'], 'contrato.pdf', { type: 'application/pdf' });
    const txt = new File(['laudo'], 'notas.txt', { type: 'text/plain' });

    expect(() => validateUploadFile(img)).not.toThrow();
    expect(() => validateUploadFile(pdf)).not.toThrow();
    expect(() => validateUploadFile(txt)).not.toThrow();
  });

  it('rejects unsupported mime types and oversized files', () => {
    const exe = new File(['bin'], 'payload.exe', { type: 'application/x-msdownload' });
    expect(() => validateUploadFile(exe)).toThrow(/Formato não suportado/i);

    const oversized = {
      name: 'huge.png',
      type: 'image/png',
      size: 11 * 1024 * 1024,
    } as File;
    expect(() => validateUploadFile(oversized)).toThrow(/10 MB/i);
  });
});
