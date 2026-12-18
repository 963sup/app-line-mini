# Decision strategies

Use the strategy that resolves the current decision.

## First principles

State the observable outcome and constraints. Separate required behavior from assumptions about the current implementation.

## Occam's razor

Compare the smallest viable fixes. Prefer the one with fewer moving parts that still preserves every contract.

## Pareto

Rank work by measured frequency and impact. Address the highest-impact cause first and measure again.

## Reverse engineering

Start at a visible result and trace calls, data and decisions back to their owner.

## Systems thinking

Trace upstream inputs, downstream effects, retries and feedback loops. Identify where a local fix could shift the failure.

## Strategic DDD

Identify the bounded Context that owns each fact. Check collaborations against the [architecture](architecture.md).

## Tactical DDD

Locate the invariant and the transaction that protects it. Keep validation and state transitions with their owner.

## Root cause analysis

Find the first divergence from expected behavior. Change one variable to test the suspected cause.

## MVP

Choose one end-to-end outcome that tests the riskiest assumption. Define success before building.

## Native first

Check the pinned platform or library for an existing solution. Document the concrete gap before adding a dependency.
