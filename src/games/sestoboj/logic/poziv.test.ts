import { describe, expect, it } from 'vitest';
import { inviteCode, inviteUrl, withoutInvite } from './poziv';

describe('poziv linkom', () => {
  it('link vodi u igru s kodom sobe', () => {
    expect(inviteUrl('https://igrice.example', 'AB3K')).toBe('https://igrice.example/sestoboj?kod=AB3K');
  });
  it('kod iz adrese: velika slova, bez razmaka i viška', () => {
    expect(inviteCode('?kod=AB3K')).toBe('AB3K');
    expect(inviteCode('?kod=ab3k')).toBe('AB3K');
    expect(inviteCode('?x=1&kod=%20ab-3k%20')).toBe('AB3K');
    expect(inviteCode('?kod=AB3KXYZ')).toBe('AB3K');
  });
  it('bez koda nema poziva; neispravan kod ostaje za poruku kao kod „Uđi“', () => {
    expect(inviteCode('')).toBeNull();
    expect(inviteCode('?mod=x')).toBeNull();
    expect(inviteCode('?kod=')).toBeNull();
    expect(inviteCode('?kod=%20')).toBeNull();
    expect(inviteCode('?kod=AB')).toBe('AB');
  });
  it('adresa bez koda zadrži putanju, ostale parametre i #', () => {
    expect(withoutInvite('https://igrice.example/sestoboj?kod=AB3K')).toBe('/sestoboj');
    expect(withoutInvite('https://igrice.example/sestoboj?a=1&kod=AB3K&b=2#x')).toBe('/sestoboj?a=1&b=2#x');
    expect(withoutInvite('https://igrice.example/sestoboj')).toBe('/sestoboj');
  });
});
