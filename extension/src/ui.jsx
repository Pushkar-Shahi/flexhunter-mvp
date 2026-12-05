import React, { useId } from 'react';

export function Input({ label, multiline, onChange, ...rest }) {
  const id = useId();
  const Control = multiline ? 'textarea' : 'input';
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <Control id={id} onChange={(event) => onChange(event.target.value)} {...rest} />
    </div>
  );
}

export function Choice({ label, checked, onChange, name }) {
  const id = useId();
  return (
    <div className="choice">
      <input id={id} type="radio" name={name} checked={checked} onChange={onChange} />
      <label htmlFor={id}>{label}</label>
    </div>
  );
}

export const Status = ({ text }) => (
  <p className="status" role="status">
    {text}
  </p>
);
