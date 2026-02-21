import { Difficulty } from "../types";

export function generateProblem(difficulty: Difficulty): { question: string, answer: string } {
  let a, b, op;
  const ops = difficulty === 'easy' ? ['+', '-'] : ['+', '-', '*', '/'];
  
  if (difficulty === 'easy') {
    a = Math.floor(Math.random() * 10) + 1;
    b = Math.floor(Math.random() * 10) + 1;
    op = ops[Math.floor(Math.random() * ops.length)];
    
    if (op === '-') {
      if (a < b) [a, b] = [b, a];
    }
  } else {
    // Extreme mode
    op = ops[Math.floor(Math.random() * ops.length)];
    if (op === '*') {
      a = Math.floor(Math.random() * 12) + 2;
      b = Math.floor(Math.random() * 12) + 2;
    } else if (op === '/') {
      b = Math.floor(Math.random() * 10) + 2;
      const res = Math.floor(Math.random() * 10) + 1;
      a = b * res;
    } else {
      a = Math.floor(Math.random() * 50) + 10;
      b = Math.floor(Math.random() * 50) + 10;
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
