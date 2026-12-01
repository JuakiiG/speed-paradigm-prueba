// State returned by the Server Actions behind our forms (read by useActionState on the client).
// `values` echoes what was submitted so a failed form keeps what the user typed.
export type FormState = {
  message?: string;
  fieldErrors?: Record<string, string>;
  values?: Record<string, string>;
};

export type FormAction = (state: FormState, formData: FormData) => Promise<FormState>;

// Outcome of a data flow that validates its input first: either a value, or field errors and/or one message.
// `resultUnknown` is set when the call may have stored its change even though no answer came back (a cut, a timeout,
// a code we did not expect). Refusals of the database and field errors never set it: they stored nothing.
export type FormOutcome<T> =
  | { ok: true; value: T }
  | { ok: false; fieldErrors: Record<string, string>; message?: string; resultUnknown?: boolean };
