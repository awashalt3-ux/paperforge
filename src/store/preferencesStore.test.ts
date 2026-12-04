import { beforeEach, describe, expect, it } from "vitest";
import { MAX_SIGNATURES, usePreferencesStore } from "@/store/preferencesStore";

function signature(number: number): string {
  return `data:image/png;base64,SIGNATURE_${number}`;
}

beforeEach(() => {
  usePreferencesStore.setState({ signatures: [] });
});

describe("saved signatures", () => {
  it("keeps the newest signature first and ignores duplicates", () => {
    const { addSignature } = usePreferencesStore.getState();
    addSignature(signature(1));
    addSignature(signature(2));
    addSignature(signature(1));

    expect(usePreferencesStore.getState().signatures).toEqual([signature(2), signature(1)]);
  });

  it("caps how many signatures are kept", () => {
    const { addSignature } = usePreferencesStore.getState();
    for (let index = 0; index <= MAX_SIGNATURES; index += 1) {
      addSignature(signature(index));
    }
    const saved = usePreferencesStore.getState().signatures;
    expect(saved).toHaveLength(MAX_SIGNATURES);
    expect(saved[0]).toBe(signature(MAX_SIGNATURES));
  });

  it("removes one signature without touching the others", () => {
    usePreferencesStore.setState({ signatures: [signature(1), signature(2)] });
    usePreferencesStore.getState().removeSignature(signature(1));
    expect(usePreferencesStore.getState().signatures).toEqual([signature(2)]);
  });
});
