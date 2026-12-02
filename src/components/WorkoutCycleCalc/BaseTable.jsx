import React from 'react';
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

export default function BaseTable(props) {
  const { tableIndex, tableData, tableColumn, unit } = props;
  const toPercent = (num) => {
    return `${Number(num * 100).toFixed(2)}%`;
  };
  return (
    <Card className="gap-2 py-4">
      <CardHeader className="px-5">
        <CardTitle className="text-base">{`中周期-${tableIndex + 1}`}</CardTitle>
      </CardHeader>
      <CardContent className="px-5">
        <div className="rounded-lg border border-border overflow-hidden">
          <Table>
            <TableCaption className="mb-2">{`中周期-${tableIndex + 1}`}</TableCaption>
            <TableHeader className="bg-muted/60">
              <TableRow>
                {tableColumn.map((col) => (
                  <TableHead key={col.id}>{col.label}</TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {tableData.map((row, idx) => (
                <TableRow key={idx} className="font-mono text-xs tabular-nums">
                  <TableCell className="font-sans font-medium">{row.week}</TableCell>
                  <TableCell>{row.group}</TableCell>
                  <TableCell>{row.count}</TableCell>
                  <TableCell>
                    {row.absoluteStrength[0].toFixed(2)}
                    {unit}/{toPercent(row.absoluteStrength[1])}
                  </TableCell>
                  <TableCell>{toPercent(row.relativeStrength)}</TableCell>
                  <TableCell>
                    {row.trainingLoad[0].toFixed(2)}
                    {unit}/{toPercent(row.trainingLoad[1])}
                  </TableCell>
                  <TableCell>
                    {row.capacity.toFixed(2)}
                    {unit}
                  </TableCell>
                  <TableCell>
                    {row.lightTraining.toFixed(2)}
                    {unit}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  );
}
