import React, { useState, useEffect, useCallback } from "react";
import { defaultRule } from "./constant";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Separator } from "@/components/ui/separator";

function NumberField({ value, min, max, step = 1, onChange, className = "" }) {
  return (
    <Input
      type="number"
      min={min}
      max={max}
      step={step}
      value={Number.isNaN(value) || value === undefined ? "" : value}
      onChange={(e) => {
        const raw = e.target.value;
        const parsed = raw === "" ? 0 : Number(raw);
        if (!Number.isNaN(parsed)) {
          onChange(parsed);
        }
      }}
      className={`h-8 font-mono text-xs tabular-nums ${className}`}
    />
  );
}

export default function ConfigArea(props) {
  const {
    oneRM,
    setOneRM,
    unit,
    setUnit,
    renderTableData,
    cycleCount,
    setCycleCount,
    progressiveOverloadWeekCount,
    setProgressiveOverloadWeekCount,
    deloadWeekCount,
    setDeloadWeekCount,
    group,
    setGroup,
    count,
    setCount,
    buffer,
    setBuffer,
    lightTrainingDegree,
    setLightTrainingDegree,
    overloadIncreaseDegree,
    setOverloadIncreaseDegree,
    deloadDegree,
    setDeloadDegree,
    isdeloadWeekBreak,
    setIsdeloadWeekBreak,
    cycleConnection,
    setCycleConnection,
  } = props;

  const [rules, setRules] = useState({
    oneRM: {
      value: 0,
      rule: (val) => typeof val === "number" && !isNaN(val),
      setter: setOneRM,
    },
    unit: {
      value: "kg",
      rule: () => true,
      setter: setUnit,
    },
    cycleCount: {
      value: 2,
      rule: (val) => typeof val === "number" && !isNaN(val),
      setter: setCycleCount,
    },
    progressiveOverloadWeekCount: {
      value: 0,
      rule: (val) => typeof val === "number" && !isNaN(val),
      setter: setProgressiveOverloadWeekCount,
    },
    deloadWeekCount: {
      value: 0,
      rule: (val) => typeof val === "number" && !isNaN(val),
      setter: setDeloadWeekCount,
    },
    isdeloadWeekBreak: {
      value: false,
      rule: () => true,
      setter: setIsdeloadWeekBreak,
    },
    group: {
      value: [],
      rule: () => true,
      setter: setGroup,
    },
    count: {
      value: [],
      rule: () => true,
      setter: setCount,
    },
    buffer: {
      value: 0,
      rule: () => true,
      setter: setBuffer,
    },
    lightTrainingDegree: {
      value: 0,
      rule: () => true,
      setter: setLightTrainingDegree,
    },
    overloadIncreaseDegree: {
      value: [],
      rule: () => true,
      setter: setOverloadIncreaseDegree,
    },
    deloadDegree: {
      value: [],
      rule: () => true,
      setter: setDeloadDegree,
    },
    cycleConnection: {
      value: [],
      rule: () => true,
      setter: setCycleConnection,
    },
  });

  const verifyRuleHandler = (key) => {
    const func = rules[key]?.rule;
    const value = rules[key]?.value;
    return func(value);
  };

  const initConfigData = () => {
    setRules((prev) => ({
      ...prev,
      oneRM: { ...prev.oneRM, value: defaultRule.oneRM },
      unit: { ...prev.unit, value: defaultRule.unit },
      cycleCount: { ...prev.cycleCount, value: defaultRule.cycleCount },
      progressiveOverloadWeekCount: {
        ...prev.progressiveOverloadWeekCount,
        value: defaultRule.progressiveOverloadWeekCount,
      },
      deloadWeekCount: {
        ...prev.deloadWeekCount,
        value: defaultRule.deloadWeekCount,
      },
      isdeloadWeekBreak: {
        ...prev.isdeloadWeekBreak,
        value: defaultRule.isdeloadWeekBreak,
      },
      group: { ...prev.group, value: structuredClone(defaultRule.group) },
      count: { ...prev.count, value: structuredClone(defaultRule.count) },
      buffer: { ...prev.buffer, value: defaultRule.buffer },
      lightTrainingDegree: {
        ...prev.lightTrainingDegree,
        value: structuredClone(defaultRule.lightTrainingDegree),
      },
      overloadIncreaseDegree: {
        ...prev.overloadIncreaseDegree,
        value: structuredClone(defaultRule.overloadIncreaseDegree),
      },
      deloadDegree: {
        ...prev.deloadDegree,
        value: structuredClone(defaultRule.deloadDegree),
      },
      cycleConnection: {
        ...prev.cycleConnection,
        value: structuredClone(defaultRule.cycleConnection),
      },
    }));
  };

  const initialize = () => {
    initConfigData();
    renderTableData();
  };

  useEffect(() => {
    initialize();
  }, []);

  useEffect(() => {
    renderTableData();
  }, [
    oneRM,
    unit,
    group,
    count,
    isdeloadWeekBreak,
    cycleConnection,
    deloadDegree,
    overloadIncreaseDegree,
    lightTrainingDegree,
    buffer,
    deloadWeekCount,
    progressiveOverloadWeekCount,
    cycleCount,
  ]);

  const handler = () => {
    Object.keys(rules).forEach((configName) => {
      if (verifyRuleHandler(configName)) {
        rules[configName]?.setter(rules[configName]?.value);
      }
    });
  };

  const deloadWeekIndex = useCallback(() => {
    const overLoadCount = rules.progressiveOverloadWeekCount.value;
    return new Array(rules.deloadWeekCount.value)
      .fill()
      ?.map((_, i) => overLoadCount + i);
  }, [rules.progressiveOverloadWeekCount.value, rules.deloadWeekCount.value]);

  const getWeekLabel = (index) => {
    const indices = deloadWeekIndex();
    const isDeloadWeek = indices?.includes(index);
    const currentDeloadWeekIdx = indices.findIndex((x) => x === index);
    const deloadStart = indices[0];

    if (rules.isdeloadWeekBreak.value) {
      return isDeloadWeek
        ? `W-${deloadStart + 1}.${currentDeloadWeekIdx + 1}`
        : `W-${index + 1}`;
    }
    return `W-${index + 1}`;
  };

  const totalWeeks =
    rules.progressiveOverloadWeekCount.value + rules.deloadWeekCount.value;

  return (
    <Card className="py-5">
      <CardHeader className="px-6 flex flex-row flex-wrap items-center justify-between gap-4">
        <CardTitle className="text-base">参数配置</CardTitle>
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex items-center gap-3">
            <span className="text-xs font-medium text-muted-foreground">重量单位</span>
            <RadioGroup
              value={rules.unit.value}
              onValueChange={(val) =>
                setRules((prev) => ({
                  ...prev,
                  unit: { ...prev.unit, value: val },
                }))
              }
              className="flex items-center gap-4"
            >
              <div className="flex items-center gap-1.5">
                <RadioGroupItem value="kg" id="unit-kg" />
                <Label htmlFor="unit-kg" className="text-xs cursor-pointer">kg</Label>
              </div>
              <div className="flex items-center gap-1.5">
                <RadioGroupItem value="lb" id="unit-lb" />
                <Label htmlFor="unit-lb" className="text-xs cursor-pointer">lb</Label>
              </div>
            </RadioGroup>
          </div>
          <Button variant="outline" size="sm" onClick={() => initialize()}>
            恢复默认数据
          </Button>
        </div>
      </CardHeader>

      <CardContent className="px-6 space-y-6">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <div className="space-y-1.5">
            <Label className="text-xs">目标动作 1RM 重量</Label>
            <NumberField
              min={0}
              max={500}
              value={rules.oneRM.value}
              onChange={(val) =>
                setRules((prev) => ({
                  ...prev,
                  oneRM: { ...prev.oneRM, value: val },
                }))
              }
            />
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs">中周期循环次数</Label>
            <NumberField
              min={1}
              max={10}
              value={rules.cycleCount.value}
              onChange={(val) =>
                setRules((prev) => {
                  const nextCycles = Math.max(1, Math.min(10, Math.round(val)));
                  const newGroupValue = prev.group.value.slice();
                  const newCountValue = prev.count.value.slice();
                  const newLightTrainingDegree = prev.lightTrainingDegree.value.slice();
                  const newCycleConnection = prev.cycleConnection.value.slice();
                  const newOverloadIncreaseDegree = prev.overloadIncreaseDegree.value.slice();
                  const newDeloadDegree = prev.deloadDegree.value.slice();
                  const diff = nextCycles - rules.cycleCount.value;

                  if (diff > 0) {
                    for (let i = 0; i < diff; i++) {
                      newGroupValue.push(
                        new Array(
                          rules.progressiveOverloadWeekCount.value +
                            rules.deloadWeekCount.value
                        ).fill(3)
                      );
                      newCountValue.push(
                        new Array(
                          rules.progressiveOverloadWeekCount.value +
                            rules.deloadWeekCount.value
                        ).fill(3)
                      );
                      newLightTrainingDegree.push(0.7);
                      newCycleConnection.push(0.02);
                      newOverloadIncreaseDegree.push(
                        new Array(rules.progressiveOverloadWeekCount.value).fill(0.02)
                      );
                      newDeloadDegree.push(
                        new Array(rules.deloadWeekCount.value).fill(0.02)
                      );
                    }
                  } else if (diff < 0) {
                    newGroupValue.splice(nextCycles);
                    newCountValue.splice(nextCycles);
                    newLightTrainingDegree.splice(nextCycles);
                    newCycleConnection.splice(nextCycles);
                    newOverloadIncreaseDegree.splice(nextCycles);
                    newDeloadDegree.splice(nextCycles);
                  }
                  return {
                    ...prev,
                    cycleCount: { ...prev.cycleCount, value: nextCycles },
                    group: { ...prev.group, value: newGroupValue },
                    count: { ...prev.count, value: newCountValue },
                    lightTrainingDegree: {
                      ...prev.lightTrainingDegree,
                      value: newLightTrainingDegree,
                    },
                    cycleConnection: {
                      ...prev.cycleConnection,
                      value: newCycleConnection,
                    },
                    overloadIncreaseDegree: {
                      ...prev.overloadIncreaseDegree,
                      value: newOverloadIncreaseDegree,
                    },
                    deloadDegree: {
                      ...prev.deloadDegree,
                      value: newDeloadDegree,
                    },
                  };
                })
              }
            />
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs">渐进超负荷周数</Label>
            <NumberField
              min={1}
              max={500}
              value={rules.progressiveOverloadWeekCount.value}
              onChange={(val) =>
                setRules((prev) => {
                  const nextWeeks = Math.max(1, Math.round(val));
                  let newGroupValue = prev.group.value.slice();
                  let newCountValue = prev.count.value.slice();
                  const newOverloadIncreaseDegree = prev.overloadIncreaseDegree.value.slice();
                  const diff = nextWeeks - rules.progressiveOverloadWeekCount.value;

                  if (diff > 0) {
                    for (let i = 0; i < diff; i += 1) {
                      const _g = newGroupValue[0] || [];
                      const _c = newCountValue[0] || [];
                      const prev_g = _g.slice(0, rules.progressiveOverloadWeekCount.value);
                      const behind_g = _g.slice(rules.progressiveOverloadWeekCount.value);
                      const prev_c = _c.slice(0, rules.progressiveOverloadWeekCount.value);
                      const behind_c = _c.slice(rules.progressiveOverloadWeekCount.value);
                      newGroupValue = newGroupValue.map(() => [...prev_g, 1, ...behind_g]);
                      newCountValue = newCountValue.map(() => [...prev_c, 1, ...behind_c]);
                    }
                    newOverloadIncreaseDegree.forEach((item) => item.push(0.02));
                  } else if (diff < 0) {
                    for (let i = 0; i < Math.abs(diff); i += 1) {
                      const _g = newGroupValue[0] || [];
                      const _c = newCountValue[0] || [];
                      const prev_g = _g.slice(0, rules.progressiveOverloadWeekCount.value + diff);
                      const behind_g = _g.slice(rules.progressiveOverloadWeekCount.value);
                      const prev_c = _c.slice(0, rules.progressiveOverloadWeekCount.value + diff);
                      const behind_c = _c.slice(rules.progressiveOverloadWeekCount.value);
                      newGroupValue = newGroupValue.map(() => [...prev_g, ...behind_g]);
                      newCountValue = newCountValue.map(() => [...prev_c, ...behind_c]);
                    }
                    newOverloadIncreaseDegree.forEach((item) => item.splice(nextWeeks));
                  }

                  return {
                    ...prev,
                    progressiveOverloadWeekCount: {
                      ...prev.progressiveOverloadWeekCount,
                      value: nextWeeks,
                    },
                    group: { ...prev.group, value: newGroupValue },
                    count: { ...prev.count, value: newCountValue },
                    overloadIncreaseDegree: {
                      ...prev.overloadIncreaseDegree,
                      value: newOverloadIncreaseDegree,
                    },
                  };
                })
              }
            />
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs">减载周数</Label>
            <NumberField
              min={1}
              max={500}
              value={rules.deloadWeekCount.value}
              onChange={(val) =>
                setRules((prev) => {
                  const nextDeload = Math.max(1, Math.round(val));
                  let newGroupValue = prev.group.value.slice();
                  let newCountValue = prev.count.value.slice();
                  const newDeloadDegree = prev.deloadDegree.value.slice();
                  const diff = nextDeload - rules.deloadWeekCount.value;

                  if (diff > 0) {
                    for (let i = 0; i < diff; i += 1) {
                      const _g = newGroupValue[0] || [];
                      const _c = newCountValue[0] || [];
                      const prev_g = _g.slice(0, rules.progressiveOverloadWeekCount.value);
                      const behind_g = _g.slice(rules.progressiveOverloadWeekCount.value);
                      const prev_c = _c.slice(0, rules.progressiveOverloadWeekCount.value);
                      const behind_c = _c.slice(rules.progressiveOverloadWeekCount.value);
                      newGroupValue = newGroupValue.map(() => [...prev_g, ...behind_g, 1]);
                      newCountValue = newCountValue.map(() => [...prev_c, ...behind_c, 1]);
                    }
                    newDeloadDegree.forEach((item) => item.push(0.1));
                  } else if (diff < 0) {
                    for (let i = 0; i < Math.abs(diff); i += 1) {
                      const _g = newGroupValue[0] || [];
                      const _c = newCountValue[0] || [];
                      const prev_g = _g.slice(0, rules.progressiveOverloadWeekCount.value);
                      const behind_g = _g.slice(
                        rules.progressiveOverloadWeekCount.value,
                        _g.length + diff
                      );
                      const prev_c = _c.slice(0, rules.progressiveOverloadWeekCount.value);
                      const behind_c = _c.slice(
                        rules.progressiveOverloadWeekCount.value,
                        _c.length + diff
                      );
                      newGroupValue = newGroupValue.map(() => [...prev_g, ...behind_g]);
                      newCountValue = newCountValue.map(() => [...prev_c, ...behind_c]);
                    }
                    newDeloadDegree.forEach((item) => item.splice(nextDeload));
                  }
                  return {
                    ...prev,
                    deloadWeekCount: {
                      ...prev.deloadWeekCount,
                      value: nextDeload,
                    },
                    group: { ...prev.group, value: newGroupValue },
                    count: { ...prev.count, value: newCountValue },
                    deloadDegree: { ...prev.deloadDegree, value: newDeloadDegree },
                  };
                })
              }
            />
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs">缓冲区比率</Label>
            <NumberField
              min={0}
              max={500}
              step={0.01}
              value={rules.buffer.value}
              onChange={(val) =>
                setRules((prev) => ({
                  ...prev,
                  buffer: { ...prev.buffer, value: val },
                }))
              }
            />
          </div>
        </div>

        <Separator />

        <div className="space-y-4">
          <div className="space-y-2">
            <Label className="text-xs font-semibold">目标动作组数</Label>
            {new Array(rules.cycleCount.value).fill().map((_, cIdx) => (
              <div key={cIdx} className="grid gap-2 sm:grid-cols-4 md:grid-cols-6">
                {totalWeeks > 0
                  ? new Array(totalWeeks).fill().map((__, i) => (
                      <div key={i} className="space-y-1">
                        <span className="text-[11px] text-muted-foreground block">
                          {`循环${cIdx + 1}-${getWeekLabel(i)}`}
                        </span>
                        <NumberField
                          min={1}
                          max={500}
                          value={
                            rules.group.value[cIdx] ? rules.group.value[cIdx][i] : 0
                          }
                          onChange={(val) =>
                            setRules((prev) => ({
                              ...prev,
                              group: {
                                ...prev.group,
                                value: prev.group.value.map((x, xi) =>
                                  xi === cIdx
                                    ? x.map((g, gi) => (gi === i ? val : g))
                                    : x
                                ),
                              },
                            }))
                          }
                        />
                      </div>
                    ))
                  : "请在上方输入周数"}
              </div>
            ))}
          </div>

          <div className="space-y-2">
            <Label className="text-xs font-semibold">目标动作次数</Label>
            {new Array(rules.cycleCount.value).fill().map((_, cIdx) => (
              <div key={cIdx} className="grid gap-2 sm:grid-cols-4 md:grid-cols-6">
                {totalWeeks > 0
                  ? new Array(totalWeeks).fill().map((__, i) => (
                      <div key={i} className="space-y-1">
                        <span className="text-[11px] text-muted-foreground block">
                          {`循环${cIdx + 1}-${getWeekLabel(i)}`}
                        </span>
                        <NumberField
                          min={1}
                          max={500}
                          value={
                            rules.count.value[cIdx] ? rules.count.value[cIdx][i] : 0
                          }
                          onChange={(val) =>
                            setRules((prev) => ({
                              ...prev,
                              count: {
                                ...prev.count,
                                value: prev.count.value.map((x, xi) =>
                                  xi === cIdx
                                    ? x.map((g, gi) => (gi === i ? val : g))
                                    : x
                                ),
                              },
                            }))
                          }
                        />
                      </div>
                    ))
                  : "请在上方输入周数"}
              </div>
            ))}
          </div>
        </div>

        <Separator />

        <div className="space-y-2">
          <Label className="text-xs font-semibold">减载周是否分段</Label>
          <p className="text-xs text-muted-foreground">
            若分段代表减载周数为 1 周，生成分段减载周 W-X.1、W-X.2 ...
          </p>
          <RadioGroup
            value={rules.isdeloadWeekBreak.value === true ? "1" : "0"}
            onValueChange={(val) =>
              setRules((prev) => ({
                ...prev,
                isdeloadWeekBreak: {
                  ...prev.isdeloadWeekBreak,
                  value: val === "1",
                },
              }))
            }
            className="flex items-center gap-6 pt-1"
          >
            <div className="flex items-center gap-2">
              <RadioGroupItem value="1" id="break-yes" />
              <Label htmlFor="break-yes" className="text-xs cursor-pointer">是</Label>
            </div>
            <div className="flex items-center gap-2">
              <RadioGroupItem value="0" id="break-no" />
              <Label htmlFor="break-no" className="text-xs cursor-pointer">否</Label>
            </div>
          </RadioGroup>
        </div>

        <Separator />

        <div className="grid gap-6 md:grid-cols-2">
          <div className="space-y-2">
            <Label className="text-xs font-semibold">渐进超负荷强度递增比率</Label>
            {new Array(rules.cycleCount.value).fill().map((_, cIdx) => (
              <div key={cIdx} className="grid gap-2 grid-cols-2 sm:grid-cols-4">
                {rules.progressiveOverloadWeekCount.value > 0
                  ? new Array(rules.progressiveOverloadWeekCount.value)
                      .fill()
                      .map((__, i) => (
                        <div key={i} className="space-y-1">
                          <span className="text-[11px] text-muted-foreground block">
                            {`循环${cIdx + 1}-${getWeekLabel(i)}`}
                          </span>
                          <NumberField
                            step={0.01}
                            min={0}
                            max={500}
                            value={rules.overloadIncreaseDegree?.value[cIdx]?.[i]}
                            onChange={(val) =>
                              setRules((prev) => ({
                                ...prev,
                                overloadIncreaseDegree: {
                                  ...prev.overloadIncreaseDegree,
                                  value: prev.overloadIncreaseDegree.value.map(
                                    (g, idx) =>
                                      idx === cIdx
                                        ? g.map((v, vi) => (vi === i ? val : v))
                                        : g
                                  ),
                                },
                              }))
                            }
                          />
                        </div>
                      ))
                  : "请在上方输入超负荷周数"}
              </div>
            ))}
          </div>

          <div className="space-y-2">
            <Label className="text-xs font-semibold">减载递减比率</Label>
            {new Array(rules.cycleCount.value).fill().map((_, cIdx) => (
              <div key={cIdx} className="grid gap-2 grid-cols-2 sm:grid-cols-4">
                {rules.deloadWeekCount.value > 0
                  ? new Array(rules.deloadWeekCount.value).fill().map((__, i) => (
                      <div key={i} className="space-y-1">
                        <span className="text-[11px] text-muted-foreground block">
                          {`循环${cIdx + 1}-${getWeekLabel(
                            i + rules.progressiveOverloadWeekCount.value
                          )}`}
                        </span>
                        <NumberField
                          step={0.01}
                          min={-100}
                          max={500}
                          value={rules.deloadDegree.value[cIdx]?.[i]}
                          onChange={(val) =>
                            setRules((prev) => ({
                              ...prev,
                              deloadDegree: {
                                ...prev.deloadDegree,
                                value: prev.deloadDegree.value.map((g, idx) =>
                                  idx === cIdx
                                    ? g.map((v, vi) => (vi === i ? val : v))
                                    : g
                                ),
                              },
                            }))
                          }
                        />
                      </div>
                    ))
                  : "请在上方输入减载周数"}
              </div>
            ))}
          </div>
        </div>

        <div className="grid gap-6 md:grid-cols-2">
          <div className="space-y-2">
            <Label className="text-xs font-semibold">轻训强度比率</Label>
            <div className="grid gap-2 grid-cols-2 sm:grid-cols-4">
              {new Array(rules.cycleCount.value).fill().map((_, cIdx) => (
                <div key={cIdx} className="space-y-1">
                  <span className="text-[11px] text-muted-foreground block">
                    {`循环${cIdx + 1}`}
                  </span>
                  <NumberField
                    step={0.01}
                    min={0}
                    max={500}
                    value={rules.lightTrainingDegree.value[cIdx]}
                    onChange={(val) =>
                      setRules((prev) => ({
                        ...prev,
                        lightTrainingDegree: {
                          ...prev.lightTrainingDegree,
                          value: prev.lightTrainingDegree.value.map((l, idx) =>
                            idx === cIdx ? val : l
                          ),
                        },
                      }))
                    }
                  />
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <Label className="text-xs font-semibold">循环衔接渐进超负荷比率</Label>
            <div className="grid gap-2 grid-cols-2 sm:grid-cols-4">
              {new Array(Math.max(0, rules.cycleCount.value - 1))
                .fill()
                .map((_, cIdx) => (
                  <div key={cIdx} className="space-y-1">
                    <span className="text-[11px] text-muted-foreground block">
                      {`循环${cIdx + 1}-循环${cIdx + 2}`}
                    </span>
                    <NumberField
                      step={0.01}
                      min={0}
                      max={500}
                      value={rules.cycleConnection.value[cIdx]}
                      onChange={(val) =>
                        setRules((prev) => ({
                          ...prev,
                          cycleConnection: {
                            ...prev.cycleConnection,
                            value: prev.cycleConnection.value.map((g, idx) =>
                              idx === cIdx ? val : g
                            ),
                          },
                        }))
                      }
                    />
                  </div>
                ))}
            </div>
          </div>
        </div>

        <div className="flex justify-end pt-2">
          <Button onClick={handler}>计算训练计划 (Go!)</Button>
        </div>
      </CardContent>
    </Card>
  );
}
