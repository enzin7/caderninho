"use client";

import CategoryPicker from "./CategoryPicker";

type CustomCat = { id: number; name: string; color: string };

export default function CustomerTypePicker({
  defaultValue,
  initialCustoms,
}: {
  defaultValue?: string;
  initialCustoms: CustomCat[];
}) {
  return (
    <CategoryPicker
      kind="CUSTOMER_TYPE"
      fieldName="type"
      label="Vínculo"
      defaultValue={defaultValue}
      initialCustoms={initialCustoms}
    />
  );
}
