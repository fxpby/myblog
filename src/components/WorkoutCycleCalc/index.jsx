import React from 'react';
import ConfigArea from './ConfigArea';
import TableArea from './TableArea';
import useConfigInitData from './useConfigInitData';

export default function Calculator() {
  const props = useConfigInitData();
  return (
    <div className="flex flex-col gap-6">
      <ConfigArea {...props} />
      <TableArea {...props} />
    </div>
  );
}
