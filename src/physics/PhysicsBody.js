class PhysicsBody {
    /**
     * 
     * @param {TransformNode} transformNode 
     * @param {PhysicsMotionType} motionType 
     * @param {boolean} startAsleep 
     * @param {HavokPlugin} havokPlugin 
     */
    constructor(transformNode, motionType, startAsleep, havokPlugin){
        /** @type {PhysicsBodyPluginData} */
        this._pluginData = undefined;
        this._physicsPlugin = havokPlugin;

        this._collisionCBEnabled = false;
        this._collisionEndedCBEnabled = false;

        this.transformNode = transformNode;

        this.startAsleep = startAsleep;
        this.disableSync = motionType == PhysicsMotionType.STATIC;
        this._prestepType = PhysicsPrestepType.DISABLED;

        this._physicsPlugin.initBody(this, motionType, this.transformNode.getWorldPosition(), this.transformNode.getWorldRotation());

        this.transformNode.physicsBody = this;

        this._nodeDisposeObserver = this.transformNode.onDisposeObservable.addListener(((node) => {
            this.dispose();
        }).bind(this));

        this._isDisposed = false;

        /** @type {PhysicsShape} */
        this._shape = null;

    }
    clone(transformNode) {
        const clonedBody = new PhysicsBody(transformNode, this.getMotionType(), this.startAsleep, this._physicsPlugin);
        clonedBody.shape = this.shape;
        clonedBody.setMassProperties(this.getMassProperties());
        clonedBody.setLinearDamping(this.getLinearDamping());
        clonedBody.setAngularDamping(this.getAngularDamping());
        return clonedBody;
    }

    get motionType(){
        return this._physicsPlugin.getMotionType(this);
    }

    set shape(shape){
        this._shape = shape;
        if(shape){
            this._physicsPlugin.setShape(this, shape);
        }
    }
    get shape(){
        return this._shape;
    }

    get disablePreStep(){
        return this._prestepType == PhysicsPrestepType.DISABLED;
    }
    set disablePreStep(value){
        this._prestepType = value ? PhysicsPrestepType.DISABLED : PhysicsPrestepType.TELEPORT;
    }

    getBoundingBox(){
        return this._physicsPlugin.getBodyBoundingBox(this);
    }

    /**
     * @param {number} eventMask 
     */
    setEventMask(eventMask){
        this._physicsPlugin.setEventMask(this, eventMask);
    }
    /**
     * @returns {number}
     */
    getEventMask(){
        return this._physicsPlugin.getEventMask(this);
    }

    /**
     * @param {[number, number]} mask 
     */
    setShapeMask(mask){
        if(this._shape){
            this._shape.filterMembershipMask = mask[0]
            this._shape.filterCollideMask = mask[1]
        }
    }
    /**
     * @param {PhysicsMotionType} motionType 
     */
    setMotionType(motionType){
        this.disableSync = motionType == PhysicsMotionType.STATIC;
        this._physicsPlugin.setMotionType(this, motionType);
    }

    getMotionType(){
        return this._physicsPlugin.getMotionType(this);
    }

    /**
     * @param {PhysicsPrestepType} prestepType 
     */
    setPrestepType(prestepType){
        this._prestepType = prestepType;
    }
    getPrestepType(){
        return this._prestepType;
    }
    computeMassProperties(){
        return this._physicsPlugin.computeMassProperties(this);
    }
    /**
     * @param {PhysicsMassProperties} massProps 
     */
    setMassProperties(massProps){
        this._physicsPlugin.setMassProperties(this, massProps);
    }
    getMassProperties(){
        return this._physicsPlugin.getMassProperties(this);
    }
    setLinearDamping(damping) {
        this._physicsPlugin.setLinearDamping(this, damping);
    }
    getLinearDamping() {
        return this._physicsPlugin.getLinearDamping(this);
    }
    setAngularDamping(damping) {
        this._physicsPlugin.setAngularDamping(this, damping);
    }
    getAngularDamping() {
        return this._physicsPlugin.getAngularDamping(this);
    }

    /**
     * @param {glMatrix.ReadonlyVec3} linVel 
     */
    setLinearVelocity(linVel) {
        this._physicsPlugin.setLinearVelocity(this, linVel);
    }
    /**
     * @param {glMatrix.ReadonlyVec3} linVel 
     */
    getLinearVelocityToRef(linVel) {
        this._physicsPlugin.getLinearVelocityToRef(this, linVel);
    }
    /**
     * @returns {glMatrix.ReadonlyVec3}
     */
    getLinearVelocity() {
        const ref = glMatrix.vec3.create();
        this.getLinearVelocityToRef(ref);
        return ref;
    }
    /**
     * @param {glMatrix.ReadonlyVec3} angVel 
     */
    setAngularVelocity(angVel) {
        this._physicsPlugin.setAngularVelocity(this, angVel);
    }
    /**
     * @param {glMatrix.ReadonlyVec3} angVel 
     */
    getAngularEulerVelocityToRef(angVel) {
        this._physicsPlugin.getAngularEulerVelocityToRef(this, angVel);
    }
    /**
     * @returns {glMatrix.ReadonlyVec3}
     */
    getAngularEulerVelocity(){
        const ref = glMatrix.vec3.create();
        this.getAngularEulerVelocityToRef(ref);
        return ref;
    }
    /**
     * @param {glMatrix.ReadonlyVec3} impulse 
     * @param {glMatrix.ReadonlyVec3} location 
     */
    applyImpulse(impulse, location) {
        this._physicsPlugin.applyImpulse(this, impulse, location);
    }
    /**
     * @param {glMatrix.ReadonlyVec3} angularImpulse 
     */
    applyAngularEulerImpulse(angularImpulse) {
        this._physicsPlugin.applyAngularEulerImpulse(this, angularImpulse);
    }
    /**
     * @param {glMatrix.ReadonlyVec3} torque 
     */
    applyTorque(torque) {
        this._physicsPlugin.applyTorque(this, torque);
    }
    /**
     * @param {glMatrix.ReadonlyVec3} force 
     * @param {glMatrix.ReadonlyVec3} location 
     */
    applyForce(force, location) {
        this._physicsPlugin.applyForce(this, force, location);
    }

    getGeometry() {
        return this._physicsPlugin.getBodyGeometry(this);
    }

    getCollisionObservable() {
        return this._physicsPlugin.getCollisionObservable(this);
    }

    getCollisionEndedObservable() {
        return this._physicsPlugin.getCollisionEndedObservable(this);
    }
    setCollisionCallbackEnabled(enabled) {
        this._collisionCBEnabled = enabled;
        this._physicsPlugin.setCollisionCallbackEnabled(this, enabled);
    }
    setCollisionEndedCallbackEnabled(enabled) {
        this._collisionEndedCBEnabled = enabled;
        this._physicsPlugin.setCollisionEndedCallbackEnabled(this, enabled);
    }
    getObjectCenterWorldToRef(ref){
        glMatrix.vec3.copy(this.transformNode.getWorldPosition());
    }
    getObjectCenterWorld() {
        const ref = glMatrix.vec3.create();
        return this.getObjectCenterWorldToRef(ref);
    }

    /**
     * 
     * @param {PhysicsBody} childBody 
     * @param {PhysicsConstraint} constraint 
     */
    addConstraint(childBody, constraint) {
        this._physicsPlugin.addConstraint(this, childBody, constraint);
    }

    setGravityFactor(factor) {
        this._physicsPlugin.setGravityFactor(this, factor);
    }
    getGravityFactor() {
        return this._physicsPlugin.getGravityFactor(this);
    }

    /**
     * Set the target transformation (position and rotation) of the body, such that the body will set its velocity to reach that target
     */
    setTargetTransform(position, rotation) {
        this._physicsPlugin.setTargetTransform(this, position, rotation);
    }

    get isDisposed(){
        return this._isDisposed;
    }


    dispose(){
        if (this._isDisposed) {
            return;
        }
        // Disable collisions CB so it doesn't fire when the body is disposed
        if (this._collisionCBEnabled) {
            this.setCollisionCallbackEnabled(false);
        }
        if (this._collisionEndedCBEnabled) {
            this.setCollisionEndedCallbackEnabled(false);
        }
        if (this._nodeDisposeObserver) {
            this.transformNode.onDisposeObservable.remove(this._nodeDisposeObserver);
            this._nodeDisposeObserver = null;
        }
        this._physicsEngine.removeBody(this);
        this._physicsPlugin.removeBody(this);
        this._physicsPlugin.disposeBody(this);
        this.transformNode.physicsBody = null;
        this._pluginData = null;
        this._isDisposed = true;
        this.shape = null;
    }
}

class PhysicsBodyPluginData {
    constructor(bodyId){
        this.hpBodyId = bodyId;
        this.userMassProps = {
            centerOfMass: undefined,
            mass: undefined,
            inertia: undefined,
            inertiaOrientation: undefined
        };
    }
}