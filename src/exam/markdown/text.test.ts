import { describe, expect, it } from 'vitest'
import { escapeBlock, escapeInline, escapeValue, splitUnescaped, unescape } from './text'

describe('escaping', () => {
  it('round-trips awkward text through escapeInline / unescape', () => {
    for (const s of ['plain', 'C:\\path\\to', 'a\\\\b', '<u>x</u>', '<U>x</U>', 'see [x] and [ ] and [X]', '\\<u>', 'ñ ₱ ° –', '']) {
      expect(unescape(escapeInline(s))).toBe(s)
    }
  })

  it('escapes what would be read as structure', () => {
    expect(escapeInline('a\\b')).toBe('a\\\\b')
    expect(escapeInline('<u>x</u>')).toBe('\\<u>x\\</u>')
    expect(escapeInline('tick [x] here')).toBe('tick \\[x] here')
    expect(escapeBlock('1. first')).toBe('1\\. first')
    expect(escapeBlock('- dash')).toBe('\\- dash')
    expect(escapeBlock('Answer: yes')).toBe('Answer\\: yes')
    expect(escapeBlock('ok\nMatch : no')).toBe('ok\nMatch \\: no')
  })

  it('leaves ordinary text and a lone backslash before a letter alone', () => {
    expect(escapeBlock('Which part of the plant?')).toBe('Which part of the plant?')
    expect(unescape('C:\\path')).toBe('C:\\path')
    expect(unescape('\\.\\-\\[')).toBe('.-[')
  })

  it('keeps blank lines between paragraphs but trims the ends and each line', () => {
    expect(escapeBlock('\n  one  \n\n  two\n\n')).toBe('one\n\ntwo')
  })

  it('flattens line breaks in single-line values', () => {
    expect(escapeValue('a\n b\r\nc')).toBe('a b c')
  })

  it('splits only on separators that are not escaped', () => {
    // a; b\; c;d  →  "a", " b; c", "d"
    expect(splitUnescaped(String.raw`a; b\; c;d`, ';').map(unescape)).toEqual(['a', ' b; c', 'd'])
    // x\\;y  →  an escaped backslash, then a real separator
    expect(splitUnescaped(String.raw`x\\;y`, ';')).toEqual([String.raw`x\\`, 'y'])
    expect(splitUnescaped('', ';')).toEqual([''])
  })
})
