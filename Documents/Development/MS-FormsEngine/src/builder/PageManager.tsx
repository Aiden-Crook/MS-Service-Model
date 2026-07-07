import * as React from "react";
import { makeStyles, tokens, Tab, TabList, Button, Text } from "@fluentui/react-components";
import type { DraftPage } from "./types";

const useStyles = makeStyles({
  root: {
    display: "flex",
    alignItems: "center",
    borderBottom: `1px solid ${tokens.colorNeutralStroke2}`,
    backgroundColor: tokens.colorNeutralBackground1,
    padding: `0 ${tokens.spacingHorizontalM}`,
    gap: tokens.spacingHorizontalXS,
  },
  tabWrap: {
    display: "flex",
    alignItems: "center",
    gap: "2px",
  },
  removeBtn: {
    border: "none",
    background: "none",
    cursor: "pointer",
    color: tokens.colorNeutralForeground3,
    padding: "2px",
    display: "flex",
    alignItems: "center",
    borderRadius: tokens.borderRadiusSmall,
    fontSize: "12px",
    ":hover": { color: tokens.colorStatusDangerForeground1 },
  },
});

interface PageManagerProps {
  pages: DraftPage[];
  activePageId: string;
  onSelectPage: (id: string) => void;
  onAddPage: () => void;
  onRemovePage: (id: string) => void;
}

export function PageManager({ pages, activePageId, onSelectPage, onAddPage, onRemovePage }: PageManagerProps): React.ReactElement {
  const classes = useStyles();
  return (
    <div className={classes.root}>
      <TabList selectedValue={activePageId} onTabSelect={(_, d) => onSelectPage(String(d.value))}>
        {pages.map((p) => (
          <Tab key={p.id} value={p.id}>
            <div className={classes.tabWrap}>
              <Text>{p.title}</Text>
              {pages.length > 1 && (
                <button
                  className={classes.removeBtn}
                  aria-label={`Remove ${p.title}`}
                  onClick={(e) => { e.stopPropagation(); onRemovePage(p.id); }}
                >
                  ×
                </button>
              )}
            </div>
          </Tab>
        ))}
      </TabList>
      <Button appearance="subtle" size="small" onClick={onAddPage} aria-label="Add page">
        + Page
      </Button>
    </div>
  );
}
