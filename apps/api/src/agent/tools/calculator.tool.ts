import { Injectable } from "@nestjs/common";

export type CalculatorInput = {
  expression: string;
};

@Injectable()
export class CalculatorTool {
  run(input: CalculatorInput): string {
    const expression = input.expression.replace(/\s+/g, "");

    if (!/^[0-9+\-*/().]+$/.test(expression)) {
      throw new Error("计算器仅支持基础算术表达式。");
    }

    const result = Function(`"use strict"; return (${expression});`)();

    if (typeof result !== "number" || Number.isNaN(result) || !Number.isFinite(result)) {
      throw new Error("计算器产生了无效的数值结果。");
    }

    return `${expression} = ${result}`;
  }
}
