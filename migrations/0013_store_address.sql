-- The shop's address was corrected in the code, but databases seeded earlier still hold the old default.
-- Only that exact default text is replaced, so an address typed in Admin > Settings is never touched.
UPDATE settings
SET value_json = REPLACE(value_json, 'Shop No 1, S Block, Savitri Market, nearby Amrit Plaza, Jagat Farm, Block E, Block F, Gamma 1, Greater Noida, Uttar Pradesh 201310', 'Shop No 1, Savitri Market, Jagat Farms, Gamma 1, Greater Noida 201308')
WHERE `key` = 'store';

UPDATE settings
SET value_json = REPLACE(value_json, 'Shop No 1, S Block, Savitri Market, nearby Amrit Plaza, Greater Noida.', 'Shop No 1, Savitri Market, Jagat Farms, Gamma 1, Greater Noida 201308.')
WHERE `key` = 'homepage';
