import * as React from "react";
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
  arrayMove,
} from "@dnd-kit/sortable";
import { makeStyles, tokens, Text } from "@fluentui/react-components";
import { SortableField } from "./SortableField";
import type { DraftPage } from "./types";

const useStyles = makeStyles({
  root: {
    flex: 1,
    display: "flex",
    flexDirection: "column",
    gap: tokens.spacingVerticalS,
    padding: tokens.spacingHorizontalL,
    overflowY: "auto",
    backgroundColor: tokens.colorNeutralBackground3,
  },
  dropZone: {
    display: "flex",
    flexDirection: "column",
    gap: tokens.spacingVerticalS,
    minHeight: "120px",
    borderRadius: tokens.borderRadiusMedium,
    padding: tokens.spacingHorizontalS,
  },
  empty: {
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    minHeight: "120px",
    borderRadius: tokens.borderRadiusMedium,
    border: `2px dashed ${tokens.colorNeutralStroke2}`,
    color: tokens.colorNeutralForeground3,
  },
});

interface BuilderCanvasProps {
  page: DraftPage;
  selectedFieldId: string | null;
  onSelectField: (id: string) => void;
  onDeleteField: (id: string) => void;
  onReorderFields: (orderedIds: string[]) => void;
}

export function BuilderCanvas({
  page,
  selectedFieldId,
  onSelectField,
  onDeleteField,
  onReorderFields,
}: BuilderCanvasProps): React.ReactElement {
  const classes = useStyles();
  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const ids = page.fields.map((f) => f.id);
    const oldIndex = ids.indexOf(String(active.id));
    const newIndex = ids.indexOf(String(over.id));
    onReorderFields(arrayMove(ids, oldIndex, newIndex));
  }

  return (
    <div className={classes.root}>
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
        <SortableContext items={page.fields.map((f) => f.id)} strategy={verticalListSortingStrategy}>
          {page.fields.length === 0 ? (
            <div className={classes.empty}>
              <Text>Click a field type in the palette to add it here</Text>
            </div>
          ) : (
            <div className={classes.dropZone}>
              {page.fields.map((field) => (
                <SortableField
                  key={field.id}
                  field={field}
                  selected={selectedFieldId === field.id}
                  onSelect={() => onSelectField(field.id)}
                  onDelete={() => onDeleteField(field.id)}
                />
              ))}
            </div>
          )}
        </SortableContext>
      </DndContext>
    </div>
  );
}
