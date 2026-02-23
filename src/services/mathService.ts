import { Difficulty } from "../types";

export function generateProblem(difficulty: Difficulty): { question: string, answer: string } {
  let a, b, op;
  const ops = difficulty === 'easy' ? ['+', '-', '*'] : ['+', '-', '*', '/', 'sqrt'];
  
  if (difficulty === 'easy') {
    op = ops[Math.floor(Math.random() * ops.length)];
    if (op === '*') {
      a = Math.floor(Math.random() * 10) + 1;
      b = Math.floor(Math.random() * 5) + 1;
    } else {
      a = Math.floor(Math.random() * 30) + 5;
      b = Math.floor(Math.random() * 30) + 5;
      if (op === '-' && a < b) [a, b] = [b, a];
    }
  } else {
    // Extreme mode
    op = ops[Math.floor(Math.random() * ops.length)];
    if (op === 'sqrt') {
      const base = Math.floor(Math.random() * 15) + 2;
      a = base * base;
      return {
        question: `√${a}`,
        answer: base.toString()
      };
    } else if (op === '*') {
      a = Math.floor(Math.random() * 20) + 5;
      b = Math.floor(Math.random() * 15) + 2;
    } else if (op === '/') {
      b = Math.floor(Math.random() * 15) + 2;
      const res = Math.floor(Math.random() * 15) + 2;
      a = b * res;
    } else {
      a = Math.floor(Math.random() * 100) + 20;
      b = Math.floor(Math.random() * 100) + 20;
    }
  }

  let answer = 0;
  switch (op) {
    case '+': answer = a + b; break;
    case '-': answer = a - b; break;
    case '*': answer = a * b; break;
    case '/': answer = a / b; break;
  }

  return {
    question: `${a} ${op} ${b}`,
    answer: answer.toString()
  };
}
