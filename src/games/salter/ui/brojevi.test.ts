import { expect, it } from 'vitest';
import { cijena, novac, uz, vrijeme, ZAPOSLENI } from './brojevi';

it('brojevi su kratki, sa zarezom i ispravnom množinom', () => {
  expect([0, 0.5, 9.99, 15, 1234, 999_999.9].map(novac)).toEqual(['0', '0,5', '9,9', '15', '1.234', '999.999']);
  expect([1e6, 1_250_000, 34.56e6, 430e6, 3.4e9, 5e12].map(novac)).toEqual(['1 mil.', '1,2 mil.', '34,5 mil.', '430 mil.', '3,4 mlrd.', '5 bil.']);
  expect([16.95, 1800, 21_000].map(cijena)).toEqual(['17', '1.800', '21.000']);
  expect([0, 61_000, 3_725_000].map(vrijeme)).toEqual(['0:00', '1:01', '1:02:05']);
  expect([1, 3, 11, 21, 25].map((n) => uz(n, ZAPOSLENI))).toEqual(['1 zaposleni', '3 zaposlena', '11 zaposlenih', '21 zaposleni', '25 zaposlenih']);
});
