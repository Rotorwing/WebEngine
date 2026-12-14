class PhysicsConstraint {
    constructor(type, options, limits){
        this.type = type ?? PhysicsConstraintType.SIX_DOF;
        this.options = options ?? {};
        this.limits = limits ?? [];
        this._pluginData = [];
    }
}