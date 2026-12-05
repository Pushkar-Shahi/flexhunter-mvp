// Shapes the AI is asked to reply in.
export const string = { type: 'string' };
export const integer = { type: 'integer' };
export const strings = { type: 'array', items: string };
export const object = (properties) => ({ type: 'object', properties, required: Object.keys(properties), additionalProperties: false });
export const arrayOf = (properties) => ({ type: 'array', items: object(properties) });
