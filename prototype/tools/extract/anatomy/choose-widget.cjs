/*
 * The widget the stage shows for an input. It comes from the control that describe-type.cjs
 * chose from the TYPE, never from a name.
 *   boolean -> switch          number -> number        string -> text
 *   union of literals / enum -> select (segmented for 3 short options or fewer)
 *   object / interface -> json    function / class instance -> none (not editable)
 */
const MAX_SEGMENTED_OPTIONS = 3;
const MAX_SEGMENTED_LENGTH = 12;

function chooseWidget(input) {
  switch (input.control) {
    case 'boolean': return 'switch';
    case 'number': return 'number';
    case 'text': return 'text';
    case 'json': return 'json';
    case 'options': {
      const options = input.options || [];
      const isShort = options.length <= MAX_SEGMENTED_OPTIONS && options.every((option) => String(option).length <= MAX_SEGMENTED_LENGTH);
      return options.length && isShort ? 'segmented' : 'select';
    }
    default: return 'none';
  }
}

module.exports = { chooseWidget };
