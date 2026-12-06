declare module 'yuka' {
  export class Vector3 {
    x: number;
    y: number;
    z: number;
    constructor(x?: number, y?: number, z?: number);
    set(x: number, y: number, z: number): this;
    copy(v: Vector3): this;
    clone(): Vector3;
    add(v: Vector3): this;
    sub(v: Vector3): this;
    multiplyScalar(s: number): this;
    length(): number;
    squaredDistanceTo(v: Vector3): number;
    distanceTo(v: Vector3): number;
    normalize(): this;
  }

  export class GameEntity {
    position: Vector3;
    rotation: { x: number; y: number; z: number; w: number };
    active: boolean;
    constructor();
    update(delta: number): this;
  }

  export class SteeringBehavior {
    weight: number;
    active: boolean;
  }

  export class SeekBehavior extends SteeringBehavior {
    target: Vector3;
    constructor(target?: Vector3);
  }

  export class ArriveBehavior extends SteeringBehavior {
    target: Vector3;
    deceleration: number;
    tolerance: number;
    constructor(target?: Vector3, deceleration?: number, tolerance?: number);
  }

  export class EvadeBehavior extends SteeringBehavior {
    pursuer: MovingEntity;
    panicDistance: number;
    constructor(pursuer?: MovingEntity, panicDistance?: number);
  }

  export class SteeringManager {
    behaviors: SteeringBehavior[];
    add(behavior: SteeringBehavior): this;
    remove(behavior: SteeringBehavior): this;
    clear(): this;
  }

  export class MovingEntity extends GameEntity {
    velocity: Vector3;
    maxSpeed: number;
    updateOrientation: boolean;
    constructor();
  }

  export class Vehicle extends MovingEntity {
    mass: number;
    maxForce: number;
    steering: SteeringManager;
    constructor();
  }

  export class EntityManager {
    entities: GameEntity[];
    constructor();
    add(entity: GameEntity): this;
    remove(entity: GameEntity): this;
    clear(): this;
    update(delta: number): this;
  }

  export abstract class State<T> {
    enter(owner: T): void;
    execute(owner: T): void;
    exit(owner: T): void;
  }

  export class StateMachine<T> {
    owner: T;
    currentState: State<T> | null;
    previousState: State<T> | null;
    globalState: State<T> | null;
    constructor(owner: T);
    update(): this;
    changeTo(id: string): this;
    revert(): this;
    add(id: string, state: State<T>): this;
    in(id: string): boolean;
  }
}
