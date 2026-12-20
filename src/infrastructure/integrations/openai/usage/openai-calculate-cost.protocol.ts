export function responseCost(input: number, output: number) {
  return Math.ceil((input * 2 + output * 8) / 5)
}
