import { unstable_rethrow } from "next/navigation";

export type FormAction<State> = (state: State, formData: FormData) => Promise<State>;

// A request that never reaches the action (dropped connection, body too large)
// rejects instead of returning a state, so show it as a form message.
export function withFailureState<State>(
  action: FormAction<State>,
  failed: (formData: FormData) => State,
): FormAction<State> {
  return async (state, formData) => {
    try {
      return await action(state, formData);
    } catch (error) {
      unstable_rethrow(error);
      return failed(formData);
    }
  };
}

export function formText(formData: FormData, name: string): string {
  const value = formData.get(name);

  return typeof value === "string" ? value : "";
}
