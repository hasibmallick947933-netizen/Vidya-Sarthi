import React, { useId } from "react";

export interface VsTableColumn<T> {
  key: string;
  header: string;
  render: (row: T) => React.ReactNode;
  isRowHeader?: boolean;
}

export function VsTable<T>({
  caption,
  columns,
  rows,
  getRowKey,
}: {
  caption: string;
  columns: VsTableColumn<T>[];
  rows: T[];
  getRowKey: (row: T) => string;
}) {
  const captionId = useId();

  return (
    <div tabIndex={0} role="region" aria-labelledby={captionId} className="vs-table-wrapper">
      <table className="vs-table">
        <caption id={captionId}>{caption}</caption>
        <thead>
          <tr>
            {columns.map((col) => (
              <th key={col.key} scope="col">
                {col.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={getRowKey(row)}>
              {columns.map((col, idx) =>
                col.isRowHeader || idx === 0 ? (
                  <th key={col.key} scope="row">
                    {col.render(row)}
                  </th>
                ) : (
                  <td key={col.key} data-label={col.header}>
                    {col.render(row)}
                  </td>
                )
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
