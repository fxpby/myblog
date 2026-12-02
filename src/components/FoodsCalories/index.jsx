import React, { useEffect, useState } from "react";
import data from "../../metadata/food-calories.json";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";

export default function Calculator(props = {}) {
  const { foods: displayFoods, extra } = props;

  const [basicData, setBaseData] = useState([]);
  const [extraData, setExtraData] = useState({});
  const [totalData, setTotalData] = useState({});

  const getItemValue = ({ value, name, type } = {}) => {
    return (
      data.find((item) => item.name === name)[type] *
      Number((Number(value) / 100).toFixed(2))
    );
  };

  const getCalcTotalItemValue = (items, extraVals, type) => {
    return (
      items
        .map((x) => getItemValue({ value: x.value, name: x.name, type }))
        .reduce((p, c) => p + c, 0) + Number(extraVals?.[type] || 0)
    );
  };

  useEffect(() => {
    if (basicData.length) {
      setTotalData({
        c: getCalcTotalItemValue(basicData, extraData, "c"),
        p: getCalcTotalItemValue(basicData, extraData, "p"),
        f: getCalcTotalItemValue(basicData, extraData, "f"),
      });
    }
  }, [basicData, extraData]);

  useEffect(() => {
    if (extra) setExtraData(extra);
    if (displayFoods) {
      setBaseData(displayFoods.map((item) => ({ ...item })));
      setTotalData({
        c: getCalcTotalItemValue(displayFoods, extra, "c"),
        p: getCalcTotalItemValue(displayFoods, extra, "p"),
        f: getCalcTotalItemValue(displayFoods, extra, "f"),
      });
    }
  }, [displayFoods, extra]);

  return (
    <div className="grid gap-6 md:grid-cols-[1.5fr_1fr] items-start">
      <div className="grid gap-4 sm:grid-cols-2">
        {basicData.map((item, i) => (
          <Card key={item.name || i} className="gap-3 py-4">
            <CardHeader className="px-4 pb-0">
              <div className="flex items-center justify-between gap-2">
                <CardTitle className="text-base">{item.name}</CardTitle>
                <Badge variant="secondary" className="font-mono text-xs">
                  {Number(item.value) || 0} g
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="px-4 space-y-3">
              <div className="flex items-center gap-2">
                <Label htmlFor={`food-${i}`} className="text-xs text-muted-foreground shrink-0">
                  重量 (g)
                </Label>
                <Input
                  id={`food-${i}`}
                  type="number"
                  min={0}
                  max={10000}
                  value={item.value}
                  onChange={(e) => {
                    const num = e.target.value === "" ? 0 : Number(e.target.value);
                    setBaseData((prev) =>
                      prev.map((x) =>
                        x.name === item.name ? { ...x, value: Number.isNaN(num) ? 0 : num } : x
                      )
                    );
                  }}
                  className="h-8 font-mono tabular-nums"
                />
              </div>
              <div className="grid grid-cols-3 gap-2 pt-1 text-xs border-t border-border">
                <div>
                  <span className="text-muted-foreground block">碳水 C</span>
                  <span className="font-mono font-medium tabular-nums">
                    {getItemValue({ value: item.value, name: item.name, type: "c" }).toFixed(1)}g
                  </span>
                </div>
                <div>
                  <span className="text-muted-foreground block">蛋白 P</span>
                  <span className="font-mono font-medium tabular-nums">
                    {getItemValue({ value: item.value, name: item.name, type: "p" }).toFixed(1)}g
                  </span>
                </div>
                <div>
                  <span className="text-muted-foreground block">脂肪 F</span>
                  <span className="font-mono font-medium tabular-nums">
                    {getItemValue({ value: item.value, name: item.name, type: "f" }).toFixed(1)}g
                  </span>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="space-y-4">
        <Card className="gap-4 py-5">
          <CardHeader className="px-5">
            <CardTitle className="text-base">额外宏量营养素</CardTitle>
          </CardHeader>
          <CardContent className="px-5 space-y-3">
            {[
              { key: "c", label: "碳水 (c / g)" },
              { key: "p", label: "蛋白 (p / g)" },
              { key: "f", label: "脂肪 (f / g)" },
            ].map(({ key, label }) => (
              <div key={key} className="grid grid-cols-[110px_1fr] items-center gap-3">
                <Label htmlFor={`extra-${key}`} className="text-xs text-muted-foreground">
                  {label}
                </Label>
                <Input
                  id={`extra-${key}`}
                  type="number"
                  min={0}
                  max={10000}
                  value={extraData[key] ?? 0}
                  onChange={(e) => {
                    const num = e.target.value === "" ? 0 : Number(e.target.value);
                    setExtraData((prev) => ({
                      ...prev,
                      [key]: Number.isNaN(num) ? 0 : num,
                    }));
                  }}
                  className="h-8 font-mono tabular-nums"
                />
              </div>
            ))}
          </CardContent>
        </Card>

        <Card className="gap-4 py-5 bg-muted/40">
          <CardHeader className="px-5">
            <CardTitle className="text-base">总数据一览</CardTitle>
          </CardHeader>
          <CardContent className="px-5 grid grid-cols-3 gap-3 text-center">
            <div className="rounded-lg border border-border bg-card p-3">
              <div className="text-xs text-muted-foreground">碳水 (C)</div>
              <div className="mt-1 font-mono text-lg font-semibold tabular-nums">
                {(totalData.c ?? 0).toFixed(1)}g
              </div>
            </div>
            <div className="rounded-lg border border-border bg-card p-3">
              <div className="text-xs text-muted-foreground">蛋白 (P)</div>
              <div className="mt-1 font-mono text-lg font-semibold tabular-nums">
                {(totalData.p ?? 0).toFixed(1)}g
              </div>
            </div>
            <div className="rounded-lg border border-border bg-card p-3">
              <div className="text-xs text-muted-foreground">脂肪 (F)</div>
              <div className="mt-1 font-mono text-lg font-semibold tabular-nums">
                {(totalData.f ?? 0).toFixed(1)}g
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
