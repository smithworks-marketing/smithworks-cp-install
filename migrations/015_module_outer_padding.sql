UPDATE settings
SET setting_value = JSON_SET(setting_value, '$.outer.padRight', '25', '$.outer.padLeft', '25')
WHERE setting_key IN ('chrome_header', 'login_module')
  AND JSON_VALID(setting_value)
  AND JSON_UNQUOTE(JSON_EXTRACT(setting_value, '$.outer.padTop')) = '0'
  AND JSON_UNQUOTE(JSON_EXTRACT(setting_value, '$.outer.padRight')) = '0'
  AND JSON_UNQUOTE(JSON_EXTRACT(setting_value, '$.outer.padBottom')) = '0'
  AND JSON_UNQUOTE(JSON_EXTRACT(setting_value, '$.outer.padLeft')) = '0';
