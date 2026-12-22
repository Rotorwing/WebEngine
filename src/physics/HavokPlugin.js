/**
 * Credit To Babylon JS (www.babylonjs.com) for the Havok Engine (https://github.com/BabylonJS/havok)
 * The This file represent a modified version of the Babylon JS Havok Wrapper (havokPlugin.ts)
 */

class HavokPlugin {
    constructor(havok){
        this._havok = havok;

        this._gravity = glMatrix.vec3.fromValues(0, -9.8, 0);

        this._maxLinearVelocity = 1000;
        this._maAngularVelocity = 1000;


        this._world = this._createWorld();

        this._physicsBodies = [];
        this._bodies = new Map();
        this._shapes = new Map();
        this._bodyCollisionObservable = new Map();
        this._constraintToBodyIdPair = new Map();

        this._tmpVec3 = [
            glMatrix.vec3.create(),
            glMatrix.vec3.create(),
            glMatrix.vec3.create()
        ];
        this._tmpQuat = [
            glMatrix.quat.create(),
            glMatrix.quat.create(),
            glMatrix.quat.create()
        ];
        this._tmpMat = [
            glMatrix.mat4.create(),
            glMatrix.mat4.create(),
            glMatrix.mat4.create(),
        ]
        this._fixedTimeStep = 0.01;

        this._queryCollector = this._havok.HP_QueryCollector_Create(1)[1];
        this.setMaxQueryCollectorHits(1);
    }

    /**
     * @param {glMatrix.ReadonlyVec3} gravity 
     */
    _createWorld(gravity){
        const origin = glMatrix.vec3.create();
        const _gravity = gravity ?? this._gravity;

        const hk_world = this._havok.HP_World_Create()[1];

        this._havok.HP_World_SetGravity(hk_world, _gravity);
        this._havok.HP_World_SetSpeedLimit(hk_world, this._maxLinearVelocity, this._maAngularVelocity);

        return new PhysicsWorld(hk_world, origin, _gravity);
    }

    /**
     * @param {glMatrix.ReadonlyVec3} gravity 
     */
    setGravity(gravity){
        this._havok.HP_World_SetGravity(this._world.world, gravity);
    }

    /**
     * @param {number} timeStep 
     */
    setTimeStep(timeStep) {
        this._fixedTimeStep = timeStep;
    }

    /**
     * @returns {number}
     */
    getTimeStep() {
        return this._fixedTimeStep;
    }

    /**
     * @param {number} maxQueryCollectorHits 
     * @returns 
     */
    setMaxQueryCollectorHits(maxQueryCollectorHits) {
        if (maxQueryCollectorHits === this._maxQueryCollectorHits) {
            return;
        }

        if (this._multiQueryCollector) {
            this._havok.HP_QueryCollector_Release(this._multiQueryCollector);
            this._multiQueryCollector = undefined;
        }

        if (maxQueryCollectorHits > 1) {
            this._multiQueryCollector = this._havok.HP_QueryCollector_Create(maxQueryCollectorHits)[1];
        }
    }
    getMaxQueryCollectorHits() {
        return this._maxQueryCollectorHits;
    }


    step(deltaTime, physicsBodies){
        physicsBodies = physicsBodies ?? this._physicsBodies;

        for (const physicsBody of this._physicsBodies) {
            if (physicsBody.disablePreStep) {
                continue;
            }
            this.setPhysicsBodyTransformation(physicsBody, physicsBody.transformNode);
        }

        this._havok.HP_World_SetIdealStepTime(this._world.world, deltaTime);
        this._havok.HP_World_Step(this._world.world, deltaTime);

        for (const physicsBody of this._physicsBodies) {
            if (!physicsBody.disableSync) {
                this.sync(physicsBody);
            }
        }

        this._notifyCollisions(this._world.world);
        this._notifyTriggers(this._world.world);

    }

    /**
     * 
     * @param {number} maxLinearVelocity 
     * @param {number} maxAngularVelocity 
     */
    setVelocityLimits(maxLinearVelocity, maxAngularVelocity) {
        this._havok.HP_World_SetSpeedLimit(this._world.world, maxLinearVelocity, maxAngularVelocity);
    }

    /**
     * @returns {number}
     */
    getMaxLinearVelocity() {
        const limits = this._havok.HP_World_GetSpeedLimit(this.world);
        return limits[1];
    }

    /**
     * @returns {number}
     */
    getMaxAngularVelocity()  {
        const limits = this._havok.HP_World_GetSpeedLimit(this.world);
        return limits[2];
    }

    /**
     * @param {TransformNode} node
     * @returns {any[]}
     */
    _getTransformInfos(node){
        return this._toTransformInfo(node.getWorldPosition(), node.getWorldRotation())
    }

    /**
     * @param {glMatrix.ReadonlyVec3} position 
     * @param {glMatrix.ReadonlyVec3} rotation 
     * @returns {any[]}
     */
    _toTransformInfo(position, rotation){
        return [position, rotation]
    }


    /**
     * 
     * @param {PhysicsBody} body 
     * @param {PhysicsMotionType} motionType 
     * @param {glMatrix.ReadonlyVec3} position 
     * @param {glMatrix.ReadonlyVec3} rotation 
     */
    initBody(body, motionType, position, rotation){
        body._pluginData = new PhysicsBodyPluginData(this._havok.HP_Body_Create()[1]);

        this._internalSetMotionType(body._pluginData, motionType);

        const newPosition = glMatrix.vec3.create();
        glMatrix.vec3.subtract(newPosition, position, this._world.origin);
        const transform = this._toTransformInfo(position, rotation);

        this._havok.HP_Body_SetQTransform(body._pluginData.hpBodyId, transform);
        this._havok.HP_World_AddBody(this._world.world, body._pluginData.hpBodyId, body.startAsleep);
        this._bodies.set(body._pluginData.hpBodyId[0], { body: body, index: 0 });
        this._physicsBodies.push(body);
    }
    /**
     * @param {PhysicsBody} body 
     */
    removeBody(body) {
        if (body._pluginData) {
            this._bodyCollisionObservable.delete(body._pluginData.hpBodyId[0]);
            this._havok.HP_World_RemoveBody(this._world.world, body._pluginData.hpBodyId);
            this._bodies.delete(body._pluginData.hpBodyId[0]);
        }
    }
    /**
     * @param {PhysicsBody} body 
     */
    sync(body) {
        this.syncTransform(body, body.transformNode);
    }
    /**
     * @param {PhysicsBody} body 
     * @param {TransformNode} transformNode 
     */
    syncTransform(body, transformNode) {
        const bodyTransform = this._havok.HP_Body_GetQTransform(body._pluginData.hpBodyId)[1];
        const bodyTranslation = bodyTransform[0];
        const bodyOrientation = bodyTransform[1];

        // console.log(body._pluginData.hpBodyId, bodyTranslation, bodyOrientation);

        const bodyPosition = glMatrix.vec3.set(this._tmpVec3[0], ...bodyTranslation);
        const bodyRotation = glMatrix.quat.set(this._tmpQuat[0], ...bodyOrientation);
        glMatrix.quat.normalize(bodyRotation, bodyRotation);

        const parent = transformNode.parent;
        if(parent){
            const finalTransform = glMatrix.mat4.fromRotationTranslationScale(this._tmpMat[0], bodyRotation, bodyPosition, transformNode.scale);

            const parentInverseTransform = glMatrix.mat4.invert(this._tmpMat[1], parent.getWorldMatrix());
            const localTransform = glMatrix.mat4.multiply(this._tmpMat[2], parentInverseTransform, finalTransform);
            // console.log(transformNode._rotation, transformNode._position, this._tmpVec3[2])
            glMatrix.mat4.decompose(transformNode._rotation, transformNode._position, this._tmpVec3[2], localTransform);
            glMatrix.quat.normalize(transformNode._rotation, transformNode._rotation);
            transformNode.dirtyTransform();
        }else{
            transformNode.position = bodyPosition;
            transformNode.rotation = bodyRotation;
        }
    }

    /**
     * @param {PhysicsBody} body 
     * @param {PhysicsShape} shape 
     */
    setShape(body, shape) {
        const shapeHandle = shape && shape._pluginData ? shape._pluginData : BigInt(0);

        this._havok.HP_Body_SetShape(body._pluginData.hpBodyId, shapeHandle);
        this._internalUpdateMassProperties(body._pluginData);
    }
    /**
     * @param {PhysicsBody} body 
     * @returns {PhysicsShape}
     */
    getShape(body) {
        const shapePluginData = this._havok.HP_Body_GetShape(body._pluginData.hpBodyId)[1];
        if (shapePluginData != 0) {
            return new PhysicsShape({ pluginData: shapePluginData }, this);
        }
        return null;
    }
    /**
     * @param {PhysicsShape} shape 
     * @returns {PhysicsShapeType}
     */
    getShapeType(shape) {
        if (shape.type) {
            return shape.type;
        } else {
            //<todo This returns a native type!
            return this._havok.HP_Shape_GetType(shape._pluginData);
        }
    }

    /**
     * @param {PhysicsBody} body 
     * @param {number} eventMask 
     */
    setEventMask(body, eventMask) {
        this._havok.HP_Body_SetEventMask(body._pluginData.hpBodyId, eventMask);
    }
    /**
     * @param {PhysicsBody} body 
     * @returns {number}
     */
    getEventMask(body) {
        return this._havok.HP_Body_GetEventMask(body.pluginData.hpBodyId)[1];
    }
    /**
     * @param {any[]} massPropsTuple 
     * @returns {PhysicsMassProperties}
     */
    _fromMassPropertiesTuple(massPropsTuple) {
        return {
            centerOfMass: glMatrix.vec3.clone(massPropsTuple[0]), //glMatrix.vec3.fromValues(...massPropsTuple[0]),
            mass: massPropsTuple[1],
            inertia: glMatrix.vec3.clone(massPropsTuple[2]), //glMatrix.vec3.fromValues(...massPropsTuple[2]),
            inertiaOrientation: glMatrix.quat.clone(massPropsTuple[3]), //glMatrix.quat.fromValues(...massPropsTuple[3]),
        };
    }

    /**
     * @param {BodyPluginData} pluginData 
     */
    _internalUpdateMassProperties(pluginData) {
        // Recompute the mass based on the shape
        const newProps = this._internalComputeMassProperties(pluginData);
        const massProps = pluginData.userMassProps;

        // Override the computed values with any the user has set
        if (massProps.centerOfMass) {
            newProps[0] = massProps.centerOfMass;
        }
        if (massProps.mass != undefined) {
            newProps[1] = massProps.mass;
        }
        if (massProps.inertia) {
            newProps[2] = massProps.inertia;
        }
        if (massProps.inertiaOrientation) {
            newProps[3] = massProps.inertiaOrientation;
        }
        this._havok.HP_Body_SetMassProperties(pluginData.hpBodyId, newProps);
    }

    /**
     * @param {BodyPluginData} pluginData 
     * @param {PhysicsMotionType} motionType 
     */
    _internalSetMotionType(pluginData, motionType) {
        switch (motionType) {
            case PhysicsMotionType.STATIC:
                this._havok.HP_Body_SetMotionType(pluginData.hpBodyId, this._havok.MotionType.STATIC);
                break;
            case PhysicsMotionType.ANIMATED:
                this._havok.HP_Body_SetMotionType(pluginData.hpBodyId, this._havok.MotionType.KINEMATIC);
                break;
            case PhysicsMotionType.DYNAMIC:
                this._havok.HP_Body_SetMotionType(pluginData.hpBodyId, this._havok.MotionType.DYNAMIC);
                break;
        }
    }
    /**
     * @param {PhysicsBody} body 
     * @param {PhysicsMotionType} motionType 
     */
    setMotionType(body, motionType) {
        this._internalSetMotionType(body._pluginData, motionType);
    }

    /**
     * @param {PhysicsBody} body 
     * @returns {PhysicsMotionType}
     */
    getMotionType(body)  {
        const type = this._havok.HP_Body_GetMotionType(body._pluginData.hpBodyId)[1];
        switch (type) {
            case this._havok.MotionType.STATIC:
                return PhysicsMotionType.STATIC;
            case this._havok.MotionType.KINEMATIC:
                return PhysicsMotionType.ANIMATED;
            case this._havok.MotionType.DYNAMIC:
                return PhysicsMotionType.DYNAMIC;
        }
        throw new Error("Unknown motion type: " + type);
    }

    /**
     * @param {PhysicsBody} body 
     * @param {PhysicsActivationControl} controlMode 
     */
    setActivationControl(body, controlMode) {
        switch (controlMode) {
            case PhysicsActivationControl.ALWAYS_ACTIVE:
                this._havok.HP_Body_SetActivationControl(body._pluginData.hpBodyId, this._havok.ActivationControl.ALWAYS_ACTIVE);
                break;
            case PhysicsActivationControl.ALWAYS_INACTIVE:
                this._havok.HP_Body_SetActivationControl(body._pluginData.hpBodyId, this._havok.ActivationControl.ALWAYS_INACTIVE);
                break;
            case PhysicsActivationControl.SIMULATION_CONTROLLED:
                this._havok.HP_Body_SetActivationControl(body._pluginData.hpBodyId, this._havok.ActivationControl.SIMULATION_CONTROLLED);
                break;
        }
    }

    /**
     * @param {BodyPluginData} pluginData 
     * @returns {any[]}
     */
    _internalComputeMassProperties(pluginData) {
        const shapeRes = this._havok.HP_Body_GetShape(pluginData.hpBodyId);
        if (shapeRes[0] == this._havok.Result.RESULT_OK) {
            const shapeMass = this._havok.HP_Shape_BuildMassProperties(shapeRes[1]);
            if (shapeMass[0] == this._havok.Result.RESULT_OK) {
                return shapeMass[1];
            }
        }

        // Failed; return a unit inertia
        return [[0, 0, 0], 1, [1, 1, 1], [0, 0, 0, 1]];
    }
    /**
     * @param {PhysicsBody} body 
     * @returns {PhysicsMassProperties}
     */
    computeMassProperties(body){
        const computed = this._internalComputeMassProperties(body._pluginData);
        return this._fromMassPropertiesTuple(computed);
    }

    /**
     * @param {PhysicsBody} body 
     * @param {PhysicsMassProperties} massProps 
     */
    setMassProperties(body, massProps){
        body._pluginData.userMassProps = massProps;
        this._internalUpdateMassProperties(body._pluginData);
    }

    /**
     * @param {PhysicsBody} body 
     * @returns {PhysicsMassProperties}
     */
    getMassProperties(body) {
        const massPropsTuple = this._havok.HP_Body_GetMassProperties(body._pluginData.hpBodyId)[1];
        return this._fromMassPropertiesTuple(massPropsTuple);
    }

    /**
     * @param {PhysicsBody} body 
     * @param {number} damping 
     */
    setLinearDamping(body, damping) {
        this._havok.HP_Body_SetLinearDamping(body._pluginData.hpBodyId, damping);
    }
    /**
     * @param {PhysicsBody} body 
     * @returns {number}
     */
    getLinearDamping(body) {
        return this._havok.HP_Body_GetLinearDamping(body._pluginData.hpBodyId)[1];
    }

    /**
     * @param {PhysicsBody} body 
     * @param {number} damping 
     */
    setAngularDamping(body, damping) {
        this._havok.HP_Body_SetAngularDamping(body._pluginData.hpBodyId, damping);
    }
    /**
     * @param {PhysicsBody} body 
     * @returns {number}
     */
    getAngularDamping(body) {
        return this._havok.HP_Body_GetAngularDamping(body._pluginData.hpBodyId)[1];
    }

    /**
     * @param {PhysicsBody} body 
     * @param {glMatrix.ReadonlyVec3} linVel 
     */
    setLinearVelocity(body, linVel){
        this._havok.HP_Body_SetLinearVelocity(body._pluginData.hpBodyId, linVel);
    }

    /**
     * @param {PhysicsBody} body 
     * @param {glMatrix.ReadonlyVec3} linVel 
     */
    getLinearVelocityToRef(body, linVel){
        const lv = this._havok.HP_Body_GetLinearVelocity(body._pluginData.hpBodyId)[1];
        glMatrix.vec3.copy(linVel, lv);
    }

    /**
     * @param {PhysicsBody} body 
     * @param {glMatrix.ReadonlyVec3} impulse 
     * @param {glMatrix.ReadonlyVec3} location 
     */
    applyImpulse(body, impulse, location) {
        this._havok.HP_Body_ApplyImpulse(body._pluginData.hpBodyId, location, impulse);
    }
    /**
     * @param {PhysicsBody} body 
     * @param {glMatrix.ReadonlyVec3} angularImpulse 
     */
    applyAngularImpulse(body, angularImpulse){
        this._havok.HP_Body_ApplyAngularImpulse(body._pluginData.hpBodyId, angularImpulse);
    }

    /**
     * @param {PhysicsBody} body 
     * @param {glMatrix.ReadonlyVec3} force 
     * @param {glMatrix.ReadonlyVec3} location 
     */
    applyForce(body, force, location){
        glMatrix.vec3.scale(this._tmpVec3[0], force, this.getTimeStep());
        this.applyImpulse(body, this._tmpVec3[0], location);
    }
    /**
     * @param {PhysicsBody} body 
     * @param {glMatrix.ReadonlyVec3} torque 
     */
    applyTorque(body, torque){
        glMatrix.vec3.scale(this._tmpVec3[0], torque, this.getTimeStep());
        this.applyAngularImpulse(body, this._tmpVec3[0]);
    }
    /**
     * @param {PhysicsBody} body 
     * @param {glMatrix.ReadonlyVec3} angVel 
     */
    setAngularVelocity(body, angVel){
        this._havok.HP_Body_SetAngularVelocity(body._pluginData.hpBodyId, angVel);
    }
    /**
     * @param {PhysicsBody} body 
     * @param {glMatrix.ReadonlyVec3} angVel 
     */
    getAngularVelocityToRef(body, angVel){
        const av = this._havok.HP_Body_GetAngularVelocity(body._pluginData.hpBodyId,)[1];
        glMatrix.vec3.copy(angVel, av);
    }

    /**
     * @param {PhysicsBody} body 
     * @param {TransformNode} node 
     */
    setPhysicsBodyTransformation(body, node){
        if (body.getPrestepType() == PhysicsPrestepType.TELEPORT || PhysicsPrestepType.ACTION) {
            const transformNode = body.transformNode;
            // const offset = body._pluginData.worldRegion.floatingOrigin;
            this._havok.HP_Body_SetQTransform(body._pluginData.hpBodyId, this._getTransformInfos(node));
        } else if (body.getPrestepType() == PhysicsPrestepType.DISABLED) {
            Logger.Warn("Prestep type is set to DISABLED. Unable to set physics body transformation.");
        } else {
            Logger.Warn("Invalid prestep type set to physics body.");
        }
            
    }

    /**
     * @param {PhysicsBody} body
     */
    setTargetTransform(body, position, rotation){
        this._havok.HP_Body_SetTargetQTransform(body._pluginData.hpBodyId, this._toTransformInfo(position, rotation));
    }

    /**
     * @param {PhysicsBody} body 
     * @param {number} factor 
     */
    setGravityFactor(body, factor){
        this._havok.HP_Body_SetGravityFactor(body._pluginData.hpBodyId, factor);
    }
    /**
     * @param {PhysicsBody} body 
     * @returns {number}
     */
    getGravityFactor(body) {
        return this._havok.HP_Body_GetGravityFactor(body._pluginData.hpBodyId)[1];
    }

    /**
     * @param {PhysicsBody} body 
     */
    disposeBody(body) {
        if (body._pluginData) {
            this._havok.HP_Body_Release(body._pluginData.hpBodyId);
            body._pluginData.hpBodyId = undefined;
        }
    }

    /**
     * 
     * @param {PhysicsShape} shape 
     * @param {PhysicsShapeType} type 
     * @param {PhysicsShapeParameters} options 
     */
    initShape(shape, type, options) {
        switch (type) {
            case PhysicsShapeType.SPHERE:
                {
                    const radius = options.radius || 1;
                    const center = options.center ? options.center : [0, 0, 0];
                    shape._pluginData = this._havok.HP_Shape_CreateSphere(center, radius)[1];
                }
                break;
            case PhysicsShapeType.BOX:
                {
                    const rotation = options.rotation ? options.rotation : [0, 0, 0, 1];
                    const extent = options.extents ? options.extents : [1, 1, 1];
                    const center = options.center ? options.center : [0, 0, 0];
                    shape._pluginData = this._havok.HP_Shape_CreateBox(center, rotation, extent)[1];
                }
                break;
            case PhysicsShapeType.CAPSULE:
                {
                    const pointA = options.pointA ? options.pointA : [0, 0, 0];
                    const pointB = options.pointB ? options.pointB : [0, 1, 0];
                    const radius = options.radius || 0;
                    shape._pluginData = this._havok.HP_Shape_CreateCapsule(pointA, pointB, radius)[1];
                }
                break;
            case PhysicsShapeType.CONTAINER:
                {
                    shape._pluginData = this._havok.HP_Shape_CreateContainer()[1];
                }
                break;
            case PhysicsShapeType.CYLINDER:
                {
                    const pointA = options.pointA ? options.pointA : [0, 0, 0];
                    const pointB = options.pointB ? options.pointB : [0, 1, 0];
                    const radius = options.radius || 0;
                    shape._pluginData = this._havok.HP_Shape_CreateCylinder(pointA, pointB, radius)[1];
                }
                break;
            case PhysicsShapeType.CONVEX_HULL:
            case PhysicsShapeType.MESH:
                {
                    const mesh = options.mesh;
                    if (mesh) {
                        const includeChildMeshes = !!options.includeChildMeshes;
                        const needIndices = type != PhysicsShapeType.CONVEX_HULL;
                        const accum = new MeshAccumulator(mesh, needIndices);
                        accum.addNodeMeshes(mesh, includeChildMeshes);

                        const positions = accum.getVertices(this._havok);
                        const numVec3s = positions.numObjects / 3;

                        if (type == PhysicsShapeType.CONVEX_HULL) {
                            shape._pluginData = this._havok.HP_Shape_CreateConvexHull(positions.offset, numVec3s)[1];
                        } else {
                            const triangles = accum.getTriangles(this._havok);
                            const numTriangles = triangles.numObjects / 3;
                            console.log("triangles:", triangles);
                            console.log("numTriangles:", numTriangles);
                            console.log("positions.offset:", positions.offset);
                            console.log("numVec3s:", numVec3s);
                            console.log("triangles.offset:", triangles.offset);
                            console.log("numTriangles", numTriangles);
                            shape._pluginData = this._havok.HP_Shape_CreateMesh(positions.offset, numVec3s, triangles.offset, numTriangles)[1];
                            accum.freeBuffer(this._havok, triangles);
                        }
                        accum.freeBuffer(this._havok, positions);
                    } else {
                        throw new Error("No mesh provided to create physics shape.");
                    }
                }
                break;
            case PhysicsShapeType.HEIGHTFIELD:
                {
                    if (options.groundMesh) {
                        // update options with datas from groundMesh
                        this._createOptionsFromGroundMesh(options);
                    }
                    if (options.numHeightFieldSamplesX && options.numHeightFieldSamplesZ && options.heightFieldSizeX && options.heightFieldSizeZ && options.heightFieldData) {
                        const totalNumHeights = options.numHeightFieldSamplesX * options.numHeightFieldSamplesZ;
                        const numBytes = totalNumHeights * 4;
                        const bufferBegin = this._havok._malloc(numBytes);

                        const heightBuffer = new Float32Array(this._havok.HEAPU8.buffer, bufferBegin, totalNumHeights);
                        for (let x = 0; x < options.numHeightFieldSamplesX; x++) {
                            for (let z = 0; z < options.numHeightFieldSamplesZ; z++) {
                                const hkBufferIndex = z * options.numHeightFieldSamplesX + x;
                                const bjsBufferIndex = (options.numHeightFieldSamplesX - 1 - x) * options.numHeightFieldSamplesZ + z;
                                heightBuffer[hkBufferIndex] = options.heightFieldData[bjsBufferIndex];
                            }
                        }

                        const scaleX = options.heightFieldSizeX / (options.numHeightFieldSamplesX - 1);
                        const scaleZ = options.heightFieldSizeZ / (options.numHeightFieldSamplesZ - 1);
                        shape._pluginData = this._havok.HP_Shape_CreateHeightField(
                            options.numHeightFieldSamplesX,
                            options.numHeightFieldSamplesZ,
                            [scaleX, 1, scaleZ],
                            bufferBegin
                        )[1];

                        this._havok._free(bufferBegin);
                    } else {
                        throw new Error("Missing required heightfield parameters");
                    }
                }
                break;
            default:
                throw new Error("Unsupported Shape Type.");
                break;
        }

        this._shapes.set(shape._pluginData[0], shape);
    }

    /**
     * @param {PhysicsShape} shape 
     * @param {number} membershipMask 
     */
    setShapeFilterMembershipMask(shape, membershipMask) {
        const collideWith = this.getShapeFilterCollideMask(shape);//this._havok.HP_Shape_GetFilterInfo(shape._pluginData)[1][1];
        this._havok.HP_Shape_SetFilterInfo(shape._pluginData, [membershipMask, collideWith]);
    }

    /**
     * @param {PhysicsBody} shape 
     * @returns {number}
     */
    getShapeFilterMembershipMask(shape) {
        return this._havok.HP_Shape_GetFilterInfo(shape._pluginData)[1][0];
    }

    /**
     * 
     * @param {PhysicsShape} shape 
     * @param {number} collideMask 
     */
    setShapeFilterCollideMask(shape, collideMask) {
        const membership = this.getShapeFilterMembershipMask(shape); //this._havok.HP_Shape_GetFilterInfo(shape._pluginData)[1][0];
        this._havok.HP_Shape_SetFilterInfo(shape._pluginData, [membership, collideMask]);
    }
    /**
     * @param {PhysicsShape} shape 
     * @returns {number}
     */
    getShapeFilterCollideMask(shape) {
        return this._havok.HP_Shape_GetFilterInfo(shape._pluginData)[1][1];
    }

    /**
     * @param {PhysicsShape} shape 
     */
    disposeShape(shape) {
        this._shapes.delete(shape._pluginData[0]);
        this._havok.HP_Shape_Release(shape._pluginData);
        shape._pluginData = undefined;
    }

    /**
     * @param {PhysicsShape} shape 
     * @param {PhysicsMaterial} material 
     */
    setMaterial(shape, material) {
        const dynamicFriction = material.friction ?? 0.5;
        const staticFriction = material.staticFriction ?? dynamicFriction;
        const restitution = material.restitution ?? 0.0;
        const frictionCombine = material.frictionCombine ?? PhysicsMaterialCombineMode.MINIMUM;
        const restitutionCombine = material.restitutionCombine ?? PhysicsMaterialCombineMode.MAXIMUM;

        const hpMaterial = [staticFriction, dynamicFriction, restitution, this._materialCombineToNative(frictionCombine), this._materialCombineToNative(restitutionCombine)];
        this._havok.HP_Shape_SetMaterial(shape._pluginData, hpMaterial);
    }

    /**
     * 
     * @param {PhysicsShape} shape 
     * @returns PhysicsMaterial
     */
    getMaterial(shape) {
        const hkMaterial = this._havok.HP_Shape_GetMaterial(shape._pluginData)[1];
        return {
            staticFriction: hkMaterial[0],
            friction: hkMaterial[1],
            restitution: hkMaterial[2],
            frictionCombine: this._nativeToMaterialCombine(hkMaterial[3]),
            restitutionCombine: this._nativeToMaterialCombine(hkMaterial[4]),
        };
    }
    /**
     * 
     * @param {PhysicsShape} shape 
     * @param {number} density 
     */
    setDensity(shape, density) {
        this._havok.HP_Shape_SetDensity(shape._pluginData, density);
    }
    /**
     * @param {PhysicsShape} shape 
     * @returns {number}
     */
    getDensity(shape) {
        return this._havok.HP_Shape_GetDensity(shape._pluginData)[1];
    }

    /**
     * 
     * @param {PhysicsShape} shape 
     * @param {PhysicsShape} newChild 
     * @param {glMatrix.ReadonlyVec3} translation 
     * @param {glMatrix.ReadonlyQuat} rotation 
     * @param {glMatrix.ReadonlyVec3} scale 
     */
    addChild(shape, newChild, translation, rotation, scale) {
        const transformNative = [
            translation ? translation : [0, 0, 0],
            rotation ? rotation : [0, 0, 0, 1],
            scale ? scale : [1, 1, 1],
        ];
        this._havok.HP_Shape_AddChild(shape._pluginData, newChild._pluginData, transformNative);
    }
    /**
     * @param {PhysicsShape} shape 
     * @param {number} childIndex 
     */
    removeChild(shape, childIndex) {
        this._havok.HP_Shape_RemoveChild(shape._pluginData, childIndex);
    }

    /**
     * @param {PhysicsShape} shape 
     * @returns {number}
     */
    getNumChildren(shape) {
        return this._havok.HP_Shape_GetNumChildren(shape._pluginData)[1];
    }

    /**
     * 
     * @param {PhysicsShape} shape 
     * @param {boolean} isTrigger 
     */
    setTrigger(shape, isTrigger) {
        this._havok.HP_Shape_SetTrigger(shape._pluginData, isTrigger);
    }

    /**
     * @param {PhysicsShape} _shape 
     * @returns {BoundingBox}
     */
    getBoundingBox(_shape) {
        // get local AABB
        const aabb = this._havok.HP_Shape_GetBoundingBox(_shape._pluginData, [
            [0, 0, 0],
            [0, 0, 0, 1],
        ])[1];
        glMatrix.vec3.set(this._tmpVec3[0], aabb[0][0], aabb[0][1], aabb[0][2]); // min
        glMatrix.vec3.set(this._tmpVec3[1], aabb[1][0], aabb[1][1], aabb[1][2]); // max
        const boundingbox = new BoundingBox(this._tmpVec3[0], this._tmpVec3[1], glMatrix.mat4.create());
        return boundingbox;
    }
    /**
     * 
     * @param {PhysicsBody} body 
     * @returns {BoundingBox}
     */
    getBodyBoundingBox(body) {
        // get local AABB
        if(!body.shape){ return null; }
        const aabb = this.getBoundingBox(body.shape);
        const boundingbox = new BoundingBox(aabb.minimum, aabb.maximum, body.transformNode.getWorldMatrix());
        return boundingbox;
    }

    /**
     * @param {PhysicsBody} body 
     * @returns {{positions:Float32Array|number[], indices:Float32Array|number[]}}
     */
    getBodyGeometry(body){
        const shape = this._havok.HP_Body_GetShape(body._pluginData.hpBodyId)[1];
        const geometryRes = this._havok.HP_Shape_CreateDebugDisplayGeometry(shape);

        if (geometryRes[0] != this._havok.Result.RESULT_OK) {
            return { positions: [], indices: [] };
        }

        const geometryInfo = this._havok.HP_DebugGeometry_GetInfo(geometryRes[1])[1];
        const positionsInPlugin = new Float32Array(this._havok.HEAPU8.buffer, geometryInfo[0], geometryInfo[1] * 3); // 3 floats per position
        const indicesInPlugin = new Uint32Array(this._havok.HEAPU8.buffer, geometryInfo[2], geometryInfo[3] * 3); // 3 indices per triangle

        // HP_DebugGeometry_Release will free the buffer in the plugin. To avoid a
        // use-after-free, we need  to make a copy of the data here.
        const positions = positionsInPlugin.slice(0);
        const indices = indicesInPlugin.slice(0);
        this._havok.HP_DebugGeometry_Release(geometryRes[1]);
        return { positions: positions, indices: indices };
    }

    
    /**
     * @param {PhysicsConstraint} constraint 
     * @param {PhysicsBody} body 
     * @param {PhysicsBody} childBody 
     */
    initConstraint(constraint, body, childBody) {
        const type = constraint.type;
        const options = constraint.options;
        if (!type || !options) {
            Logger.Warn("No constraint type or options. Constraint is invalid.");
            return;
        }

        constraint._pluginData = constraint._pluginData ?? [];
        const jointId = this._havok.HP_Constraint_Create()[1];
        constraint._pluginData.push(jointId);

        // body parenting
        const bodyA = body._pluginData.hpBodyId;
        const bodyB = childBody._pluginData.hpBodyId;
        this._havok.HP_Constraint_SetParentBody(jointId, bodyA);
        this._havok.HP_Constraint_SetChildBody(jointId, bodyB);

        this._constraintToBodyIdPair.set(jointId[0], [bodyA[0], bodyB[0]]);

        // anchors
        const pivotA = options.pivotA ? options.pivotA : glMatrix.vec3.create();
        const axisA = options.axisA ?? glMatrix.vec3.fromValues(1,0,0);
        const perpAxisA = this._tmpVec3[0];
        if (options.perpAxisA) {
            glMatrix.vec3.copy(perpAxisA, options.perpAxisA);
        } else {
            glMatrix.vec3.set(this._tmpVec3[2], axisA[0], 0, axisA[2]);
            glMatrix.vec3.cross(perpAxisA, this._tmpVec3[2], axisA);
            glMatrix.vec3.normalize(perpAxisA, perpAxisA);
            // axisA.getNormalToRef(perpAxisA);
        }
        this._havok.HP_Constraint_SetAnchorInParent(jointId, pivotA, axisA, perpAxisA);
        const pivotB = options.pivotB ? options.pivotB : glMatrix.vec3.create();
        const axisB = options.axisB ?? glMatrix.vec3.fromValues(1,0,0);
        const perpAxisB = this._tmpVec3[1];
        if (options.perpAxisB) {
            glMatrix.vec3.copy(perpAxisB, options.perpAxisB)
        } else {
            glMatrix.vec3.set(this._tmpVec3[2], axisB[0], 0, axisB[2]);
            glMatrix.vec3.cross(perpAxisB, this._tmpVec3[2], axisB);
            glMatrix.vec3.normalize(perpAxisB, perpAxisB);
            // axisB.getNormalToRef(perpAxisB);
        }
        this._havok.HP_Constraint_SetAnchorInChild(jointId, pivotB, axisB, perpAxisB);

        // Save the options that were used for initializing the constraint for debugging purposes
        // Check first to avoid copying the same options multiple times
        if (!constraint._initOptions) {
            constraint._initOptions = {
                axisA: glMatrix.vec3.clone(axisA),
                axisB: glMatrix.vec3.clone(axisB),
                perpAxisA: glMatrix.vec3.clone(perpAxisA),
                perpAxisB: glMatrix.vec3.clone(perpAxisB),
                pivotA: glMatrix.vec3.fromValues(pivotA[0], pivotA[1], pivotA[2]),
                pivotB: glMatrix.vec3.fromValues(pivotB[0], pivotB[1], pivotB[2]),
            };
        }

        if (type == PhysicsConstraintType.LOCK) {
            this._havok.HP_Constraint_SetAxisMode(jointId, this._havok.ConstraintAxis.LINEAR_X, this._havok.ConstraintAxisLimitMode.LOCKED);
            this._havok.HP_Constraint_SetAxisMode(jointId, this._havok.ConstraintAxis.LINEAR_Y, this._havok.ConstraintAxisLimitMode.LOCKED);
            this._havok.HP_Constraint_SetAxisMode(jointId, this._havok.ConstraintAxis.LINEAR_Z, this._havok.ConstraintAxisLimitMode.LOCKED);
            this._havok.HP_Constraint_SetAxisMode(jointId, this._havok.ConstraintAxis.ANGULAR_X, this._havok.ConstraintAxisLimitMode.LOCKED);
            this._havok.HP_Constraint_SetAxisMode(jointId, this._havok.ConstraintAxis.ANGULAR_Y, this._havok.ConstraintAxisLimitMode.LOCKED);
            this._havok.HP_Constraint_SetAxisMode(jointId, this._havok.ConstraintAxis.ANGULAR_Z, this._havok.ConstraintAxisLimitMode.LOCKED);
        } else if (type == PhysicsConstraintType.DISTANCE) {
            const distance = options.maxDistance || 0;
            const dist3d = this._havok.ConstraintAxis.LINEAR_DISTANCE;
            this._havok.HP_Constraint_SetAxisMode(jointId, dist3d, this._havok.ConstraintAxisLimitMode.LIMITED);
            this._havok.HP_Constraint_SetAxisMinLimit(jointId, dist3d, distance);
            this._havok.HP_Constraint_SetAxisMaxLimit(jointId, dist3d, distance);
        } else if (type == PhysicsConstraintType.HINGE) {
            this._havok.HP_Constraint_SetAxisMode(jointId, this._havok.ConstraintAxis.LINEAR_X, this._havok.ConstraintAxisLimitMode.LOCKED);
            this._havok.HP_Constraint_SetAxisMode(jointId, this._havok.ConstraintAxis.LINEAR_Y, this._havok.ConstraintAxisLimitMode.LOCKED);
            this._havok.HP_Constraint_SetAxisMode(jointId, this._havok.ConstraintAxis.LINEAR_Z, this._havok.ConstraintAxisLimitMode.LOCKED);
            this._havok.HP_Constraint_SetAxisMode(jointId, this._havok.ConstraintAxis.ANGULAR_Y, this._havok.ConstraintAxisLimitMode.LOCKED);
            this._havok.HP_Constraint_SetAxisMode(jointId, this._havok.ConstraintAxis.ANGULAR_Z, this._havok.ConstraintAxisLimitMode.LOCKED);
        } else if (type == PhysicsConstraintType.PRISMATIC) {
            this._havok.HP_Constraint_SetAxisMode(jointId, this._havok.ConstraintAxis.LINEAR_Y, this._havok.ConstraintAxisLimitMode.LOCKED);
            this._havok.HP_Constraint_SetAxisMode(jointId, this._havok.ConstraintAxis.LINEAR_Z, this._havok.ConstraintAxisLimitMode.LOCKED);
            this._havok.HP_Constraint_SetAxisMode(jointId, this._havok.ConstraintAxis.ANGULAR_X, this._havok.ConstraintAxisLimitMode.LOCKED);
            this._havok.HP_Constraint_SetAxisMode(jointId, this._havok.ConstraintAxis.ANGULAR_Y, this._havok.ConstraintAxisLimitMode.LOCKED);
            this._havok.HP_Constraint_SetAxisMode(jointId, this._havok.ConstraintAxis.ANGULAR_Z, this._havok.ConstraintAxisLimitMode.LOCKED);
        } else if (type == PhysicsConstraintType.SLIDER) {
            this._havok.HP_Constraint_SetAxisMode(jointId, this._havok.ConstraintAxis.LINEAR_Y, this._havok.ConstraintAxisLimitMode.LOCKED);
            this._havok.HP_Constraint_SetAxisMode(jointId, this._havok.ConstraintAxis.LINEAR_Z, this._havok.ConstraintAxisLimitMode.LOCKED);
            this._havok.HP_Constraint_SetAxisMode(jointId, this._havok.ConstraintAxis.ANGULAR_Y, this._havok.ConstraintAxisLimitMode.LOCKED);
            this._havok.HP_Constraint_SetAxisMode(jointId, this._havok.ConstraintAxis.ANGULAR_Z, this._havok.ConstraintAxisLimitMode.LOCKED);
        } else if (type == PhysicsConstraintType.BALL_AND_SOCKET) {
            this._havok.HP_Constraint_SetAxisMode(jointId, this._havok.ConstraintAxis.LINEAR_X, this._havok.ConstraintAxisLimitMode.LOCKED);
            this._havok.HP_Constraint_SetAxisMode(jointId, this._havok.ConstraintAxis.LINEAR_Y, this._havok.ConstraintAxisLimitMode.LOCKED);
            this._havok.HP_Constraint_SetAxisMode(jointId, this._havok.ConstraintAxis.LINEAR_Z, this._havok.ConstraintAxisLimitMode.LOCKED);
        } else if (type == PhysicsConstraintType.SIX_DOF) {
            const sixdofData = constraint;
            for (const l of sixdofData.limits) {
                const axId = this._constraintAxisToNative(l.axis);
                if ((l.minLimit ?? -1) == 0 && (l.maxLimit ?? -1) == 0) {
                    this._havok.HP_Constraint_SetAxisMode(jointId, axId, this._havok.ConstraintAxisLimitMode.LOCKED);
                } else {
                    if (l.minLimit != undefined) {
                        this._havok.HP_Constraint_SetAxisMode(jointId, axId, this._havok.ConstraintAxisLimitMode.LIMITED);
                        this._havok.HP_Constraint_SetAxisMinLimit(jointId, axId, l.minLimit);
                    }

                    if (l.maxLimit != undefined) {
                        this._havok.HP_Constraint_SetAxisMode(jointId, axId, this._havok.ConstraintAxisLimitMode.LIMITED);
                        this._havok.HP_Constraint_SetAxisMaxLimit(jointId, axId, l.maxLimit);
                    }
                }
                if (l.stiffness) {
                    // console.log(this._havok.HP_Constraint_GetAxisStiffness(jointId, axId));
                    this._havok.HP_Constraint_SetAxisStiffness(jointId, axId, l.stiffness);
                }
                if (l.damping) {
                    // console.log(this._havok.HP_Constraint_GetAxisDamping(jointId, axId));
                    this._havok.HP_Constraint_SetAxisDamping(jointId, axId, l.damping);
                }
            }
        } else {
            throw new Error("Unsupported Constraint Type.");
        }

        const collisionEnabled = !!options.collision;
        this._havok.HP_Constraint_SetCollisionsEnabled(jointId, collisionEnabled);
        this._havok.HP_Constraint_SetEnabled(jointId, true);
    }

    /**
     * 
     * @param {PhysicsConstraint} constraint 
     * @returns {ConstrainedBodyPair[]}
     */
    getBodiesUsingConstraint(constraint) {
        /** @type {ConstrainedBodyPair[]} */
        const pairs = [];
        for (const jointId of constraint._pluginData) {
            const bodyIds = this._constraintToBodyIdPair.get(jointId[0]);
            if (bodyIds) {
                const parentBodyInfo = this._bodies.get(bodyIds[0]);
                const childBodyInfo = this._bodies.get(bodyIds[1]);
                if (parentBodyInfo && childBodyInfo) {
                    pairs.push({ parentBody: parentBodyInfo.body, parentBodyIndex: parentBodyInfo.index, childBody: childBodyInfo.body, childBodyIndex: childBodyInfo.index });
                }
            }
        }
        return pairs;
    }

    /**
     * @param {PhysicsBody} body 
     * @param {PhysicsBody} childBody 
     * @param {PhysicsConstraint} constraint
     */
    addConstraint(body, childBody, constraint) {
        //<todo It's real weird that initConstraint() is called only after adding to a body!
        this.initConstraint(constraint, body, childBody);
    }

    /**
     * @param {PhysicsConstraint} constraint 
     * @param {boolean} isEnabled 
     */
    setEnabled(constraint, isEnabled) {
        for (const jointId of constraint._pluginData) {
            this._havok.HP_Constraint_SetEnabled(jointId, isEnabled);
        }
    }

    /**
     * 
     * @param {PhysicsConstraint} constraint 
     * @returns {boolean}
     */
    getEnabled(constraint) {
        const firstId = constraint._pluginData && constraint._pluginData[0];
        if (firstId) {
            return this._havok.HP_Constraint_GetEnabled(firstId)[1];
        }
        return false;
    }

    /**
     * @param {PhysicsConstraint} constraint 
     * @param {boolean} isEnabled 
     */
    setCollisionsEnabled(constraint, isEnabled){
        for (const jointId of constraint._pluginData) {
            this._havok.HP_Constraint_SetCollisionsEnabled(jointId, isEnabled);
        }
    }

    /**
     * @param {PhysicsConstraint} constraint 
     * @returns {boolean}
     */
    getCollisionsEnabled(constraint) {
        const firstId = constraint._pluginData && constraint._pluginData[0];
        if (firstId) {
            return this._havok.HP_Constraint_GetCollisionsEnabled(firstId)[1];
        }
        return false;
    }

    /**
     * 
     * @param {PhysicsConstraint} constraint 
     * @param {PhysicsConstraintAxis} axis 
     * @param {number} friction 
     */
    setAxisFriction(constraint, axis, friction) {
        for (const jointId of constraint._pluginData) {
            this._havok.HP_Constraint_SetAxisFriction(jointId, this._constraintAxisToNative(axis), friction);
        }
    }
    /**
     * 
     * @param {PhysicsConstraint} constraint 
     * @param {PhysicsConstraintAxis} axis 
     * @returns {number}
     */
    getAxisFriction(constraint, axis) {
        const firstId = constraint._pluginData && constraint._pluginData[0];
        if (firstId) {
            return this._havok.HP_Constraint_GetAxisFriction(firstId, this._constraintAxisToNative(axis))[1];
        }
        return null;
    }

    /**
     * @param {PhysicsConstraint} constraint 
     * @param {PhysicsConstraintAxis} axis 
     * @param {PhysicsConstraintAxisLimitMode} limitMode 
     */
    setAxisMode(constraint, axis, limitMode) {
        for (const jointId of constraint._pluginData) {
            this._havok.HP_Constraint_SetAxisMode(jointId, this._constraintAxisToNative(axis), this._limitModeToNative(limitMode));
        }
    }

    /**
     * @param {PhysicsConstraint} constraint 
     * @param {PhysicsConstraintAxis} axis 
     * @returns {PhysicsConstraintAxisLimitMode}
     */
    getAxisMode(constraint, axis) {
        const firstId = constraint._pluginData && constraint._pluginData[0];
        if (firstId) {
            const mode = this._havok.HP_Constraint_GetAxisMode(firstId, this._constraintAxisToNative(axis))[1];
            return this._nativeToLimitMode(mode);
        }
        return null;
    }

    /**
     * @param {PhysicsConstraint} constraint 
     * @param {PhysicsConstraintAxis} axis 
     * @param {number} limit 
     */
    setAxisMinLimit(constraint, axis, limit) {
        for (const jointId of constraint._pluginData) {
            this._havok.HP_Constraint_SetAxisMinLimit(jointId, this._constraintAxisToNative(axis), limit);
        }
    }

    /**
     * @param {PhysicsConstraint} constraint 
     * @param {PhysicsConstraintAxis} axis 
     * @returns {number}
     */
    getAxisMinLimit(constraint, axis) {
        const firstId = constraint._pluginData && constraint._pluginData[0];
        if (firstId) {
            return this._havok.HP_Constraint_GetAxisMinLimit(firstId, this._constraintAxisToNative(axis))[1];
        }
        return null;
    }

    /**
     * @param {PhysicsConstraint} constraint 
     * @param {PhysicsConstraintAxis} axis 
     * @param {number} limit 
     */
    setAxisMaxLimit(constraint, axis, limit) {
        for (const jointId of constraint._pluginData) {
            this._havok.HP_Constraint_SetAxisMaxLimit(jointId, this._constraintAxisToNative(axis), limit);
        }
    }

    /**
     * @param {PhysicsConstraint} constraint 
     * @param {PhysicsConstraintAxis} axis 
     * @returns {number}
     */
    getAxisMaxLimit(constraint, axis) {
        const firstId = constraint._pluginData && constraint._pluginData[0];
        if (firstId) {
            return this._havok.HP_Constraint_GetAxisMaxLimit(firstId, this._constraintAxisToNative(axis))[1];
        }
        return null;
    }

    /**
     * @param {PhysicsConstraint} constraint 
     * @param {PhysicsConstraintAxis} axis 
     * @param {PhysicsConstraintMotorType} motorType 
     */
    setAxisMotorType(constraint, axis, motorType) {
        for (const jointId of constraint._pluginData) {
            this._havok.HP_Constraint_SetAxisMotorType(jointId, this._constraintAxisToNative(axis), this._constraintMotorTypeToNative(motorType));
        }
    }

    /**
     * @param {PhysicsConstraint} constraint 
     * @param {PhysicsConstraintAxis} axis 
     * @returns {PhysicsConstraintMotorType}
     */
    getAxisMotorType(constraint, axis) {
        const firstId = constraint._pluginData && constraint._pluginData[0];
        if (firstId) {
            return this._nativeToMotorType(this._havok.HP_Constraint_GetAxisMotorType(firstId, this._constraintAxisToNative(axis))[1]);
        }
        return null;
    }

    /**
     * @param {PhysicsConstraint} constraint 
     * @param {PhysicsConstraintAxis} axis 
     * @param {number} target 
     */
    setAxisMotorTarget(constraint, axis, target) {
        for (const jointId of constraint._pluginData) {
            this._havok.HP_Constraint_SetAxisMotorTarget(jointId, this._constraintAxisToNative(axis), target);
        }
    }

    /**
     * @param {PhysicsConstraint} constraint 
     * @param {PhysicsConstraintAxis} axis 
     * @returns {number}
     */
    getAxisMotorTarget(constraint, axis) {
        const firstId = constraint._pluginData && constraint._pluginData[0];
        if (firstId) {
            return this._havok.HP_Constraint_GetAxisMotorTarget(constraint._pluginData, this._constraintAxisToNative(axis))[1];
        }
        return null;
    }

    /**
     * @param {PhysicsConstraint} constraint 
     * @param {PhysicsConstraintAxis} axis 
     * @param {number} maxForce 
     */
    setAxisMotorMaxForce(constraint, axis, maxForce) {
        for (const jointId of constraint._pluginData) {
            this._havok.HP_Constraint_SetAxisMotorMaxForce(jointId, this._constraintAxisToNative(axis), maxForce);
        }
    }

    /**
     * 
     * @param {PhysicsConstraint} constraint 
     * @param {PhysicsConstraintAxis} axis 
     * @returns {number}
     */
    getAxisMotorMaxForce(constraint, axis) {
        const firstId = constraint._pluginData && constraint._pluginData[0];
        if (firstId) {
            return this._havok.HP_Constraint_GetAxisMotorMaxForce(firstId, this._constraintAxisToNative(axis))[1];
        }
        return null;
    }

    /**
     * @param {PhysicsConstraint} constraint 
     */
    disposeConstraint(constraint) {
        for (const jointId of constraint._pluginData) {
            this._havok.HP_Constraint_SetEnabled(jointId, false);
            this._havok.HP_Constraint_Release(jointId);
        }
        constraint._pluginData.length = 0;
    }

    /**
     * 
     * @param {any} hitData 
     * @param {ProximityCastResult | PhysicsRaycastResult | ShapeCastResult} result 
     */
    _populateHitData(hitData, result) {
        const hitBody = this._bodies.get(hitData[0][0]);
        result.body = hitBody?.body;
        result.bodyIndex = hitBody?.index;
        const hitShape = this._shapes.get(hitData[1][0]);
        result.shape = hitShape;

        const hitPos = hitData[3];
        const hitNormal = hitData[4];
        const hitTriangle = hitData[5];

        
        result.setHitData(hitNormal, hitPos, hitTriangle);
    }

    /**
     * 
     * @param {glMatrix.ReadonlyVec3} from 
     * @param {glMatrix.ReadonlyVec3} to 
     * @param {PhysicsRaycastResult} result 
     * @param {RaycastQuery} query 
     * @returns 
     */
    raycast(from, to, result, query){
        const world = this._world.world;

        const queryMembership = query?.membership ?? ~0;
        const queryCollideWith = query?.collideWith ?? ~0;
        const shouldHitTriggers = query?.shouldHitTriggers ?? false;
        const bodyToIgnore = query?.ignoreBody ? [BigInt(query.ignoreBody._pluginData.hpBodyId[0])] : [BigInt(0)];

        const results = Array.isArray(result) ? result : [result];
        for (const raycastResult of results) {
            raycastResult.reset(from, to);
        }

        const queryCollector =  this._queryCollector;
        const hkQuery = [from, to, [queryMembership, queryCollideWith], shouldHitTriggers, bodyToIgnore];
        this._havok.HP_World_CastRayWithCollector(world, queryCollector, hkQuery);

        const numHits = this._havok.HP_QueryCollector_GetNumHits(queryCollector)[1];
        if (numHits <= 0) {
            return;
        }

        if (!results.length) {
            for (let i = 0; i < numHits; i++) {
                const raycastResult = new PhysicsRaycastResult();
                raycastResult.reset(from, to);
                results.push(raycastResult);
            }
        }

        // QueryCollector results are not sorted by distance, so we need to sort them manually
        const hitDatas = new Array(numHits);
        for (let i = 0; i < numHits; i++) {
            const [, hitData] = this._havok.HP_QueryCollector_GetCastRayResult(queryCollector, i)[1];

            const hitPos = hitData[3];
            // Use offsetFrom for distance calculation since hitPos is in Havok's offset space
            glMatrix.vec3.set(this._tmpVec3[0],
                from[0] - hitPos[0],
                from[1] - hitPos[1],
                from[2] - hitPos[2]);

            const distance = glMatrix.vec3.sqrLen(this._tmpVec3[0]);

            hitDatas[i] = {
                hitData,
                distance: distance,
            };
        }

        hitDatas.sort((a, b) => a.distance - b.distance);

        for (let i = 0; i < Math.min(numHits, results.length); i++) {
            const raycastResult = results[i];
            const hitData = hitDatas[i];

            this._populateHitData(hitData.hitData, raycastResult);
            raycastResult.setHitDistance(Math.sqrt(hitData.distance));
        }
    }
    
    /**
     * @param {PhysicsPointProximityQuery} query 
     * @param {ProximityCastResult} result
     */
    pointProximity(query, result) {
        const queryMembership = query?.collisionFilter?.membership ?? ~0;
        const queryCollideWith = query?.collisionFilter?.collideWith ?? ~0;

        result.reset();

        const bodyToIgnore = query.ignoreBody ? [BigInt(query.ignoreBody._pluginData.hpBodyId[0])] : [BigInt(0)];
        
        const world = this._world.world;

        const hkQuery = [query.position, query.maxDistance, [queryMembership, queryCollideWith], query.shouldHitTriggers, bodyToIgnore];
        this._havok.HP_World_PointProximityWithCollector(world, this._queryCollector, hkQuery);

        if (this._havok.HP_QueryCollector_GetNumHits(this._queryCollector)[1] > 0) {
            const [distance, hitData] = this._havok.HP_QueryCollector_GetPointProximityResult(this._queryCollector, 0)[1];

            this._populateHitData(hitData, result);
            result.setHitDistance(distance);
        }
    }

    /**
     * 
     * @param {PhysicsShapeProximityCastQuery} query 
     * @param {ProximityCastResult} inputShapeResult 
     * @param {ProximityCastResult} hitShapeResult 
     * @returns 
     */
    shapeProximity(query, inputShapeResult, hitShapeResult) {
        inputShapeResult.reset();
        hitShapeResult.reset();
        const shapeId = query.shape._pluginData;
        const bodyToIgnore = query.ignoreBody ? [BigInt(query.ignoreBody._pluginData.hpBodyId[0])] : [BigInt(0)];

        const world = this._world.world;

        const hkQuery = [shapeId, query.position, query.rotation, query.maxDistance, query.shouldHitTriggers, bodyToIgnore];
        this._havok.HP_World_ShapeProximityWithCollector(world, this._queryCollector, hkQuery);

        if (this._havok.HP_QueryCollector_GetNumHits(this._queryCollector)[1] > 0) {
            const [distance, hitInputData, hitShapeData] = this._havok.HP_QueryCollector_GetShapeProximityResult(this._queryCollector, 0)[1];

            this._populateHitData(hitInputData, inputShapeResult);
            this._populateHitData(hitShapeData, hitShapeResult);

            inputShapeResult.setHitDistance(distance);
            hitShapeResult.setHitDistance(distance);
        }
    }

    /**
     * 
     * @param {PhysicsShapeCastQuery} query 
     * @param {ShapeCastResult} inputShapeResult 
     * @param {ShapeCastResult} hitShapeResult 
     * @returns 
     */
    shapeCast(query, inputShapeResult, hitShapeResult) {
        inputShapeResult.reset();
        hitShapeResult.reset();

        const shapeId = query.shape._pluginData;
        const bodyToIgnore = query.ignoreBody ? [BigInt(query.ignoreBody._pluginData.hpBodyId[0])] : [BigInt(0)];

        const hkQuery = [
            shapeId,
            query.rotation,
            query.startPosition,
            query.endPosition,
            query.shouldHitTriggers,
            bodyToIgnore,
        ];
        this._havok.HP_World_ShapeCastWithCollector(this._world.world, this._queryCollector, hkQuery);

        if (this._havok.HP_QueryCollector_GetNumHits(this._queryCollector)[1] > 0) {
            const [fractionAlongRay, hitInputData, hitShapeData] = this._havok.HP_QueryCollector_GetShapeCastResult(this._queryCollector, 0)[1];

            this._populateHitData(hitInputData, inputShapeResult);
            this._populateHitData(hitShapeData, hitShapeResult);

            inputShapeResult.setHitFraction(fractionAlongRay);
            hitShapeResult.setHitFraction(fractionAlongRay);
        }
    }

    /**
     * @param {PhysicsBody} body 
     * @returns {Observable}
     */
    getCollisionObservable(body) {
        const bodyId = body._pluginData.hpBodyId[0];
        let observable = this._bodyCollisionObservable.get(bodyId);
        if (!observable) {
            observable = new Observable();
            this._bodyCollisionObservable.set(bodyId, observable);
        }
        return observable;
    }

    /**
     * 
     * @param {PhysicsBody} body 
     * @param {*} instanceIndex 
     * @returns {Observable}
     */
    getCollisionEndedObservable(body) {
        const bodyId = body._pluginData.hpBodyId[0];
        let observable = this._bodyCollisionEndedObservable.get(bodyId);
        if (!observable) {
            observable = new Observable();
            this._bodyCollisionEndedObservable.set(bodyId, observable);
        }
        return observable;
    }

    /**
     * @param {PhysicsBody} body 
     * @param {boolean} enabled 
     */
    setCollisionCallbackEnabled(body, enabled) {
        // Register for collide events by default
        const collideEvents = this._havok.EventType.COLLISION_STARTED.value | this._havok.EventType.COLLISION_CONTINUED.value | this._havok.EventType.COLLISION_FINISHED.value;
        if (body._pluginData) {
            this._havok.HP_Body_SetEventMask(body._pluginData.hpBodyId, enabled ? collideEvents : 0);
        }
    }

    /**
     * @param {PhysicsBody} body 
     * @param {boolean} enabled 
     */
    setCollisionEndedCallbackEnabled(body, enabled) {
        // Register to collide ended events
        let currentCollideEvents = this._havok.HP_Body_GetEventMask(body._pluginData.hpBodyId)[1];
        // update with the ended mask
        currentCollideEvents = enabled
            ? currentCollideEvents | this._havok.EventType.COLLISION_FINISHED.value
            : currentCollideEvents & ~this._havok.EventType.COLLISION_FINISHED.value;
        
        if (body._pluginData) {
            this._havok.HP_Body_SetEventMask(body._pluginData.hpBodyId, currentCollideEvents);
        }
    }

    _notifyTriggers(world) {
        const targetWorld = world ?? this.world;
        let eventAddress = this._havok.HP_World_GetTriggerEvents(targetWorld)[1];
        const event = new TriggerEvent();
        while (eventAddress) {
            TriggerEvent.readToRef(this._havok.HEAPU8.buffer, eventAddress, event);

            const bodyInfoA = this._bodies.get(event.bodyIdA);
            const bodyInfoB = this._bodies.get(event.bodyIdB);

            // Bodies may have been disposed between events. Check both still exist.
            if (bodyInfoA && bodyInfoB) {
                const triggerCollisionInfo = {
                    collider: bodyInfoA.body,
                    colliderIndex: bodyInfoA.index,
                    collidedAgainst: bodyInfoB.body,
                    collidedAgainstIndex: bodyInfoB.index,
                    type: this._nativeTriggerCollisionValueToCollisionType(event.type),
                };
                this.onTriggerCollisionObservable.notifyObservers(triggerCollisionInfo);
            }

            eventAddress = this._havok.HP_World_GetNextTriggerEvent(targetWorld, eventAddress);
        }
    }

    _notifyCollisions(world) {
        const targetWorld = world ?? this.world;
        let eventAddress = this._havok.HP_World_GetCollisionEvents(targetWorld)[1];
        const event = new CollisionEvent();
        const worldAddr = Number(targetWorld);

        while (eventAddress) {
            CollisionEvent.readToRef(this._havok.HEAPU8.buffer, eventAddress, event);
            const bodyInfoA = this._bodies.get(event.contactOnA.bodyId);
            const bodyInfoB = this._bodies.get(event.contactOnB.bodyId);

            // Add floating origin offset back to collision contact positions.
            // Both contacts are in the same world, so use the region's floating origin.
            // event.contactOnA.position.addInPlace(regionOffset);
            // event.contactOnB.position.addInPlace(regionOffset);

            // Bodies may have been disposed between events. Check both still exist.
            if (bodyInfoA && bodyInfoB) {
                const collisionInfo = {
                    collider: bodyInfoA.body,
                    colliderIndex: bodyInfoA.index,
                    collidedAgainst: bodyInfoB.body,
                    collidedAgainstIndex: bodyInfoB.index,
                    type: this._nativeCollisionValueToCollisionType(event.type),
                };
                if (collisionInfo.type === PhysicsEventType.COLLISION_FINISHED) {
                    this.onCollisionEndedObservable.notifyObservers(collisionInfo);
                } else {
                    glMatrix.vec3.subtract(this._tmpVec3[0], event.contactOnB.position, event.contactOnA.position);
                    const distance = glMatrix.vec3.dot(this._tmpVec3[0], event.contactOnA.normal);
                    collisionInfo.point = event.contactOnA.position;
                    collisionInfo.distance = distance;
                    collisionInfo.impulse = event.impulseApplied;
                    collisionInfo.normal = event.contactOnA.normal;
                    this.onCollisionObservable.notifyObservers(collisionInfo);
                }

                if (this._bodyCollisionObservable.size && collisionInfo.type !== PhysicsEventType.COLLISION_FINISHED) {
                    const observableA = this._bodyCollisionObservable.get(event.contactOnA.bodyId);
                    const observableB = this._bodyCollisionObservable.get(event.contactOnB.bodyId);
                    glMatrix.vec3.subtract(this._tmpVec3[0], event.contactOnA.position, event.contactOnB.position);
                    const distance = glMatrix.vec3.dot(this._tmpVec3[0], event.contactOnB.normal);
                    if (observableA) {
                        observableA.notifyObservers(collisionInfo);
                    }
                    if (observableB) {
                        const collisionInfoB = {
                            collider: bodyInfoB.body,
                            colliderIndex: bodyInfoB.index,
                            collidedAgainst: bodyInfoA.body,
                            collidedAgainstIndex: bodyInfoA.index,
                            point: event.contactOnB.position,
                            distance: distance,
                            impulse: event.impulseApplied,
                            normal: event.contactOnB.normal,
                            type: this._nativeCollisionValueToCollisionType(event.type),
                        };
                        observableB.notifyObservers(collisionInfoB);
                    }
                } else if (this._bodyCollisionEndedObservable.size) {
                    const observableA = this._bodyCollisionEndedObservable.get(event.contactOnA.bodyId);
                    const observableB = this._bodyCollisionEndedObservable.get(event.contactOnB.bodyId);
                    glMatrix.vec3.subtract(this._tmpVec3[0], event.contactOnA.position, event.contactOnB.position);
                    const distance = glMatrix.vec3.dot(this._tmpVec3[0], event.contactOnB.normal);
                    if (observableA) {
                        observableA.notifyObservers(collisionInfo);
                    }
                    if (observableB) {
                        const collisionInfoB = {
                            collider: bodyInfoB.body,
                            colliderIndex: bodyInfoB.index,
                            collidedAgainst: bodyInfoA.body,
                            collidedAgainstIndex: bodyInfoA.index,
                            point: event.contactOnB.position,
                            distance: distance,
                            impulse: event.impulseApplied,
                            normal: event.contactOnB.normal,
                            type: this._nativeCollisionValueToCollisionType(event.type),
                        };
                        observableB.notifyObservers(collisionInfoB);
                    }
                }
            }

            eventAddress = this._havok.HP_World_GetNextCollisionEvent(worldAddr, eventAddress);
        }
    }

    get numBodies() {
        return this._havok.HP_World_GetNumBodies(this.world)[1];
    }

    dispose() {
        if (this._queryCollector) {
            this._havok.HP_QueryCollector_Release(this._queryCollector);
            this._queryCollector = undefined;
        }
        if (this._multiQueryCollector) {
            this._havok.HP_QueryCollector_Release(this._multiQueryCollector);
            this._multiQueryCollector = undefined;
        }

        // Dispose all world regions (includes the default world)
        this._havok.HP_World_Release(this.world);

        this.world = undefined;
    }

    /**
     * @param {PhysicsConstraintMotorType} motorType 
     * @returns {any}
     */
    _constraintMotorTypeToNative(motorType) {
        switch (motorType) {
            case PhysicsConstraintMotorType.POSITION:
                return this._havok.ConstraintMotorType.POSITION;
            case PhysicsConstraintMotorType.VELOCITY:
                return this._havok.ConstraintMotorType.VELOCITY;
        }
        return this._havok.ConstraintMotorType.NONE;
    }

    /**
     * @param {any} motorType 
     * @returns {PhysicsConstraintMotorType}
     */
    _nativeToMotorType(motorType) {
        switch (motorType) {
            case this._havok.ConstraintMotorType.POSITION:
                return PhysicsConstraintMotorType.POSITION;
            case this._havok.ConstraintMotorType.VELOCITY:
                return PhysicsConstraintMotorType.VELOCITY;
        }
        return PhysicsConstraintMotorType.NONE;
    }

    /**
     * @param {PhysicsMaterialCombineMode} mat 
     * @returns {any}
     */
    _materialCombineToNative(mat) {
        switch (mat) {
            case PhysicsMaterialCombineMode.GEOMETRIC_MEAN:
                return this._havok.MaterialCombine.GEOMETRIC_MEAN;
            case PhysicsMaterialCombineMode.MINIMUM:
                return this._havok.MaterialCombine.MINIMUM;
            case PhysicsMaterialCombineMode.MAXIMUM:
                return this._havok.MaterialCombine.MAXIMUM;
            case PhysicsMaterialCombineMode.ARITHMETIC_MEAN:
                return this._havok.MaterialCombine.ARITHMETIC_MEAN;
            case PhysicsMaterialCombineMode.MULTIPLY:
                return this._havok.MaterialCombine.MULTIPLY;
        }
    }

    /**
     * @param {any} mat 
     * @returns {PhysicsMaterialCombineMode}
     */
    _nativeToMaterialCombine(mat) {
        switch (mat) {
            case this._havok.MaterialCombine.GEOMETRIC_MEAN:
                return PhysicsMaterialCombineMode.GEOMETRIC_MEAN;
            case this._havok.MaterialCombine.MINIMUM:
                return PhysicsMaterialCombineMode.MINIMUM;
            case this._havok.MaterialCombine.MAXIMUM:
                return PhysicsMaterialCombineMode.MAXIMUM;
            case this._havok.MaterialCombine.ARITHMETIC_MEAN:
                return PhysicsMaterialCombineMode.ARITHMETIC_MEAN;
            case this._havok.MaterialCombine.MULTIPLY:
                return PhysicsMaterialCombineMode.MULTIPLY;
            default:
                return undefined;
        }
    }

    /**
     * @param {PhysicsConstraintAxis} axId 
     * @returns {any}
     */
    _constraintAxisToNative(axId) {
        switch (axId) {
            case PhysicsConstraintAxis.LINEAR_X:
                return this._havok.ConstraintAxis.LINEAR_X;
            case PhysicsConstraintAxis.LINEAR_Y:
                return this._havok.ConstraintAxis.LINEAR_Y;
            case PhysicsConstraintAxis.LINEAR_Z:
                return this._havok.ConstraintAxis.LINEAR_Z;
            case PhysicsConstraintAxis.ANGULAR_X:
                return this._havok.ConstraintAxis.ANGULAR_X;
            case PhysicsConstraintAxis.ANGULAR_Y:
                return this._havok.ConstraintAxis.ANGULAR_Y;
            case PhysicsConstraintAxis.ANGULAR_Z:
                return this._havok.ConstraintAxis.ANGULAR_Z;
            case PhysicsConstraintAxis.LINEAR_DISTANCE:
                return this._havok.ConstraintAxis.LINEAR_DISTANCE;
        }
    }

    /**
     * @param {number} mode 
     * @returns {PhysicsConstraintAxisLimitMode}
     */
    _nativeToLimitMode(mode) {
        switch (mode) {
            case this._havok.ConstraintAxisLimitMode.FREE:
                return PhysicsConstraintAxisLimitMode.FREE;
            case this._havok.ConstraintAxisLimitMode.LIMITED:
                return PhysicsConstraintAxisLimitMode.LIMITED;
            case this._havok.ConstraintAxisLimitMode.LOCKED:
                return PhysicsConstraintAxisLimitMode.LOCKED;
        }

        return PhysicsConstraintAxisLimitMode.FREE;
    }

    /**
     * @param {PhysicsConstraintAxisLimitMode} mode 
     * @returns {any}
     */
    _limitModeToNative(mode) {
        switch (mode) {
            case PhysicsConstraintAxisLimitMode.FREE:
                return this._havok.ConstraintAxisLimitMode.FREE;
            case PhysicsConstraintAxisLimitMode.LIMITED:
                return this._havok.ConstraintAxisLimitMode.LIMITED;
            case PhysicsConstraintAxisLimitMode.LOCKED:
                return this._havok.ConstraintAxisLimitMode.LOCKED;
        }
    }

    /**
     * @param {number} type 
     * @returns {PhysicsEventType}
     */
    _nativeCollisionValueToCollisionType(type) {
        switch (type) {
            case this._havok.EventType.COLLISION_STARTED.value:
                return PhysicsEventType.COLLISION_STARTED;
            case this._havok.EventType.COLLISION_FINISHED.value:
                return PhysicsEventType.COLLISION_FINISHED;
            case this._havok.EventType.COLLISION_CONTINUED.value:
                return PhysicsEventType.COLLISION_CONTINUED;
        }

        return PhysicsEventType.COLLISION_STARTED;
    }

    /**
     * 
     * @param {number} type 
     * @returns {PhysicsEventType}
     */
    _nativeTriggerCollisionValueToCollisionType(type) {
        switch (type) {
            case 8:
                return PhysicsEventType.TRIGGER_ENTERED;
            case 16:
                return PhysicsEventType.TRIGGER_EXITED;
        }
        return PhysicsEventType.TRIGGER_ENTERED;
    }

    
}

class PhysicsWorld {
    constructor(hk_world, origin, gravity){
        this.world = hk_world;
        this.origin = glMatrix.vec3.clone(origin);
        this.gravity = glMatrix.vec3.clone(gravity);
    }
}


class CastingResult {
    constructor(){
        this.hasHit = false;
        this.hitNormal = glMatrix.vec3.create();
        this.hitPoint = glMatrix.vec3.create();
        this.triangleIndex = -1;

        /** @type {PhysicsBody} */
        this.body = undefined;
        this.bodyIndex = undefined;
        /** @type {PhysicsShape} */
        this.shape = undefined;

    }

    reset(){
        this.hasHit = false;
        glMatrix.vec3.zero(this.hitNormal);
        glMatrix.vec3.zero(this.hitPoint);
        this.triangleIndex = -1;

        this.body = undefined;
        this.bodyIndex = undefined;
        this.shape = undefined;
    }
}

class PhysicsRaycastResult extends CastingResult{
    constructor(){
        super();

        this.hitDistance = 0;
        this.rayFromWorld = glMatrix.vec3.create();
        this.rayToWorld = glMatrix.vec3.create();

    }
    setHitDistance(distance) {
        this.hitDistance = distance;
    }

    calculateHitDistance(){
        this.hitDistance = glMatrix.vec3.dist(this.rayFromWorld, this.rayToWorld);
    }

    reset(from, to){
        super.reset();

        glMatrix.vec3.copy(this.rayFromWorld, from);
        glMatrix.vec3.copy(this.rayToWorld, to);
        this.hitDistance = 0;


        this.body = undefined;
        this.bodyIndex = undefined;
        this.shape = undefined;
    }

    setHitData(normal, point, index){
        this.hasHit = true;
        glMatrix.vec3.copy(this.hitNormal, normal);
        glMatrix.vec3.copy(this.hitPoint, point);
        this.triangleIndex = index ?? -1;
    }
}

class ShapeCastResult extends CastingResult {
    constructor(){
        super();

        this.hitFraction = 0;
    }
    setHitFraction(fraction) {
        this.hitFraction = fraction;
    }

    reset(from, to){
        super.reset();
        this.hitFraction = 0;
    }

    setHitData(normal, point, index){
        this.hasHit = true;
        glMatrix.vec3.copy(this.hitNormal, normal);
        glMatrix.vec3.copy(this.hitPoint, point);
        this.triangleIndex = index ?? -1;
    }
}


class CollisionContactPoint {
    constructor(){
        this.bodyId = BigInt(0);
        this.position = glMatrix.vec3.create();
        this.normal = glMatrix.vec3.create();
    }

}

class CollisionEvent {
    constructor(){
        this.contactOnA = new CollisionContactPoint();
        this.contactOnB = new CollisionContactPoint();
        this.impulseApplied = 0;
        this.type = 0;
    }

    /**
     * 
     * @param {any} buffer - The Havok memory buffer to read from.
     * @param {number} offset - The byte offset of the event data.
     * @param {CollisionEvent} eventOut - The collision event object to update.
     */
    static readToRef(buffer, offset, eventOut){
        const intBuf = new Int32Array(buffer, offset);
        const floatBuf = new Float32Array(buffer, offset);
        const offA = 2;
        eventOut.contactOnA.bodyId = BigInt(intBuf[offA]); //<todo Need to get the high+low words!
        glMatrix.vec3.set(eventOut.contactOnA.position, floatBuf[offA + 8], floatBuf[offA + 9], floatBuf[offA + 10]);
        glMatrix.vec3.set(eventOut.contactOnA.normal, floatBuf[offA + 11], floatBuf[offA + 12], floatBuf[offA + 13]);
        const offB = 18;
        eventOut.contactOnB.bodyId = BigInt(intBuf[offB]);
        glMatrix.vec3.set(eventOut.contactOnB.position, floatBuf[offB + 8], floatBuf[offB + 9], floatBuf[offB + 10]);
        glMatrix.vec3.set(eventOut.contactOnB.normal, floatBuf[offB + 11], floatBuf[offB + 12], floatBuf[offB + 13]);
        eventOut.impulseApplied = floatBuf[offB + 13 + 3];
        eventOut.type = intBuf[0];
    }
}

class TriggerEvent {
    constructor(){
        this.bodyIdA = BigInt(0);
        this.bodyIdB = BigInt(0);
        this.type = 0;
    }

    /**
     * 
     * @param {any} buffer 
     * @param {number} offset 
     * @param {TriggerEvent} eventOut 
     */
    static readToRef(buffer, offset, eventOut){
        const intBuf = new Int32Array(buffer, offset);
        eventOut.type = intBuf[0];
        eventOut.bodyIdA = BigInt(intBuf[2]);
        eventOut.bodyIdB = BigInt(intBuf[6]);
    }
}

const PhysicsMotionType = Object.freeze({
    STATIC: 0,
    ANIMATED: 1,
    DYNAMIC : 2,
});

const PhysicsPrestepType = Object.freeze({
    DISABLED: 0,
    TELEPORT: 1,
    ACTION : 2,
});

const PhysicsActivationControl = Object.freeze({
    SIMULATION_CONTROLLED: 0,
    ALWAYS_ACTIVE: 1,
    ALWAYS_INACTIVE : 2,
});

const PhysicsShapeType = Object.freeze({
    SPHERE: 0,
    BOX: 1,
    CAPSULE: 2,
    CONTAINER: 3,
    CYLINDER: 4,
    CONVEX_HULL: 5,
    MESH: 6,
    HEIGHTFIELD: 7,
});

const PhysicsConstraintAxis = Object.freeze({
    LINEAR_X: 1,
    LINEAR_Y: 2,
    LINEAR_Z: 3,
    ANGULAR_X: 4,
    ANGULAR_Y: 5,
    ANGULAR_Z: 6,
    LINEAR_DISTANCE: 7,
});

const PhysicsConstraintType = Object.freeze({
    LOCK: 1,
    DISTANCE: 2,
    HINGE: 3,
    PRISMATIC: 4,
    SLIDER: 5,
    BALL_AND_SOCKET: 6,
    SIX_DOF: 7,
});


const PhysicsMaterialCombineMode = Object.freeze({
    GEOMETRIC_MEAN:1,
    MINIMUM:2,
    MAXIMUM:3,
    ARITHMETIC_MEAN:4,
    MULTIPLY:5
});