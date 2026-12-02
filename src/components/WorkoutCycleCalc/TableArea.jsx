import React from 'react';
import BaseTable from './BaseTable';

export default function TableArea(props) {
  const { tableDataList, tableColumn, unit } = props;

  return (
    <div className="flex flex-col gap-5">
      {tableDataList?.map((table, index) => (
        <BaseTable
          key={index}
          tableIndex={index}
          tableData={table}
          tableColumn={tableColumn}
          unit={unit}
        />
      ))}
    </div>
  );
}
