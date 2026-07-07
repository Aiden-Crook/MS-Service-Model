import { describe, it, expect } from "vitest";
import { builderReducer, BuilderState } from "../builderReducer";
import { emptyForm } from "../types";

function initialState(): BuilderState {
  return { form: emptyForm("test-form"), selectedFieldId: null, dirty: false };
}

describe("builderReducer", () => {
  it("SET_FORM_TITLE updates title and marks dirty", () => {
    const s = builderReducer(initialState(), { type: "SET_FORM_TITLE", title: "My Form" });
    expect(s.form.title).toBe("My Form");
    expect(s.dirty).toBe(true);
  });

  it("SET_FORM_ID updates id and marks dirty", () => {
    const s = builderReducer(initialState(), { type: "SET_FORM_ID", id: "my-form" });
    expect(s.form.id).toBe("my-form");
    expect(s.dirty).toBe(true);
  });

  it("ADD_FIELD appends field and selects it", () => {
    const s = builderReducer(initialState(), { type: "ADD_FIELD", pageId: "page-1", fieldType: "text" });
    expect(s.form.pages[0].fields).toHaveLength(1);
    expect(s.form.pages[0].fields[0].type).toBe("text");
    expect(s.selectedFieldId).toBe(s.form.pages[0].fields[0].id);
  });

  it("REMOVE_FIELD removes field and clears selection", () => {
    let s = builderReducer(initialState(), { type: "ADD_FIELD", pageId: "page-1", fieldType: "text" });
    const fieldId = s.form.pages[0].fields[0].id;
    s = builderReducer(s, { type: "REMOVE_FIELD", pageId: "page-1", fieldId });
    expect(s.form.pages[0].fields).toHaveLength(0);
    expect(s.selectedFieldId).toBeNull();
  });

  it("REORDER_FIELDS reorders correctly", () => {
    let s = builderReducer(initialState(), { type: "ADD_FIELD", pageId: "page-1", fieldType: "text" });
    s = builderReducer(s, { type: "ADD_FIELD", pageId: "page-1", fieldType: "email" });
    const [f1, f2] = s.form.pages[0].fields;
    s = builderReducer(s, { type: "REORDER_FIELDS", pageId: "page-1", orderedIds: [f2.id, f1.id] });
    expect(s.form.pages[0].fields[0].id).toBe(f2.id);
    expect(s.form.pages[0].fields[1].id).toBe(f1.id);
  });

  it("REORDER_FIELDS ignores partial orderedIds to prevent field loss", () => {
    let s = builderReducer(initialState(), { type: "ADD_FIELD", pageId: "page-1", fieldType: "text" });
    s = builderReducer(s, { type: "ADD_FIELD", pageId: "page-1", fieldType: "email" });
    const [f1] = s.form.pages[0].fields;
    // Send only one of the two field ids — should be ignored
    const after = builderReducer(s, { type: "REORDER_FIELDS", pageId: "page-1", orderedIds: [f1.id] });
    expect(after.form.pages[0].fields).toHaveLength(2); // unchanged
  });

  it("UPDATE_FIELD patches field properties", () => {
    let s = builderReducer(initialState(), { type: "ADD_FIELD", pageId: "page-1", fieldType: "text" });
    const fieldId = s.form.pages[0].fields[0].id;
    s = builderReducer(s, {
      type: "UPDATE_FIELD",
      pageId: "page-1",
      fieldId,
      patch: { label: "Full Name", required: true },
    });
    expect(s.form.pages[0].fields[0].label).toBe("Full Name");
    expect(s.form.pages[0].fields[0].required).toBe(true);
  });

  it("ADD_PAGE adds a new page", () => {
    const s = builderReducer(initialState(), { type: "ADD_PAGE" });
    expect(s.form.pages).toHaveLength(2);
    expect(s.form.pages[1].title).toBe("Page 2");
  });

  it("REMOVE_PAGE removes the page", () => {
    let s = builderReducer(initialState(), { type: "ADD_PAGE" });
    const pageId = s.form.pages[1].id;
    s = builderReducer(s, { type: "REMOVE_PAGE", pageId });
    expect(s.form.pages).toHaveLength(1);
  });

  it("REMOVE_PAGE does not remove last page", () => {
    const s = builderReducer(initialState(), { type: "REMOVE_PAGE", pageId: "page-1" });
    expect(s.form.pages).toHaveLength(1);
  });

  it("SELECT_FIELD sets selectedFieldId", () => {
    const s = builderReducer(initialState(), { type: "SELECT_FIELD", fieldId: "abc" });
    expect(s.selectedFieldId).toBe("abc");
  });

  it("LOAD_FORM resets state", () => {
    let s = builderReducer(initialState(), { type: "SET_FORM_TITLE", title: "Dirty" });
    const newForm = emptyForm("loaded");
    s = builderReducer(s, { type: "LOAD_FORM", form: newForm });
    expect(s.form.id).toBe("loaded");
    expect(s.dirty).toBe(false);
  });
});
