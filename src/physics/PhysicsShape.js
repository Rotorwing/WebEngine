class PhysicsShape {
    constructor(options, havokPlugin){
        this._pluginData = undefined;
        this._physicsPlugin = havokPlugin;
        this._type;
        this._material;
        this._isTrigger = false;;
        this._isDisposed = false;

        if (options.pluginData !== undefined && options.pluginData !== null) {
            this._pluginData = options.pluginData;
            this._type = this._physicsPlugin.getShapeType(this);
        } else if (options.type !== undefined && options.type !== null) {
            this._type = options.type;
            const parameters = options.parameters ?? {};
            this._physicsPlugin.initShape(this, options.type, parameters);
        }
    }

    set filterMembershipMask(membershipMask) {
        this._physicsPlugin.setShapeFilterMembershipMask(this, membershipMask);
    }
    get filterMembershipMask() {
        return this._physicsPlugin.getShapeFilterMembershipMask(this);
    }

    set filterCollideMask(collideMask) {
        this._physicsPlugin.setShapeFilterCollideMask(this, collideMask);
    }
    get filterCollideMask() {
        return this._physicsPlugin.getShapeFilterCollideMask(this);
    }

    /**
     * @param {PhysicsMaterial} material
     */
    set material(material) {
        this._physicsPlugin.setMaterial(this, material);
        this._material = material;
    }
    /**
     * @returns {PhysicsMaterial}
     */
    get material() {
        if (!this._material) {
            this._material = this._physicsPlugin.getMaterial(this);
        }
        return this._material;
    }
    set density(density) {
        this._physicsPlugin.setDensity(this, density);
    }
    get density() {
        return this._physicsPlugin.getDensity(this);
    }

    /**
     * 
     * @param {TransformNode} parentTransform 
     * @param {PhysicsShape} newChild 
     * @param {TransformNode} childTransform 
     */
    addChildFromParent(parentTransform, newChild, childTransform) {
        const childToWorld = childTransform.getWorldMatrix();
        const parentToWorld = parentTransform.getWorldMatrix();
        glMatrix.mat4.invert(parentToWorld, parentToWorld);
        const childToParent = glMatrix.mat4.create();
        glMatrix.mat4.multiply(childToParent, childToWorld, parentToWorld);
        const translation = glMatrix.vec3.create();
        const rotation = glMatrix.quat.create();
        const scale = glMatrix.vec3.create();
        glMatrix.mat4.decompose(rotation, translation, scale, childToParent);
        this._physicsPlugin.addChild(this, newChild, translation, rotation, scale);
    }

    /**
     * 
     * @param {PhysicsShape} newChild 
     * @param {glMatrix.ReadonlyVec3|null} translation 
     * @param {glMatrix.ReadonlyQuat|null} rotation 
     * @param {glMatrix.ReadonlyVec3|null} scale 
     */
    addChild(newChild, translation, rotation, scale) {
        this._physicsPlugin.addChild(this, newChild, translation, rotation, scale);
    }

    removeChild(childIndex) {
        this._physicsPlugin.removeChild(this, childIndex);
    }

    getNumChildren() {
        return this._physicsPlugin.getNumChildren(this);
    }

    /**
     * @returns {BoundingBox}
     */
    getBoundingBox() {
        return this._physicsPlugin.getBoundingBox(this);
    }

    set isTrigger(isTrigger) {
        if (this._isTrigger === isTrigger) {
            return;
        }
        this._isTrigger = isTrigger;
        this._physicsPlugin.setTrigger(this, isTrigger);
    }

    get isTrigger() {
        return this._isTrigger;
    }

    dispose() {
        if (this._isDisposed) {
            return;
        }
        this._physicsPlugin.disposeShape(this);
        this._isDisposed = true;
    }
}

class PhysicsShapeSphere extends PhysicsShape {
    /**
     * @param {glMatrix.ReadonlyVec3} center 
     * @param {number} radius 
     * @param {HavokPlugin} havokPlugin 
     */
    constructor(center, radius, havokPlugin){
        super({type: PhysicsShapeType.SPHERE, parameters: { center: center, radius: radius } }, havokPlugin);
    }
}

class PhysicsShapeCapsule extends PhysicsShape {
    /**
     * @param {glMatrix.ReadonlyVec3} pointA 
     * @param {glMatrix.ReadonlyVec3} pointB 
     * @param {number} radius 
     * @param {HavokPlugin} havokPlugin 
     */
    constructor(pointA, pointB, radius, havokPlugin) {
        super({ type: PhysicsShapeType.CAPSULE, parameters: { pointA: pointA, pointB: pointB, radius: radius } }, havokPlugin);
    }
}

class PhysicsShapeCylinder extends PhysicsShape {
    /**
     * @param {glMatrix.ReadonlyVec3} pointA 
     * @param {glMatrix.ReadonlyVec3} pointB 
     * @param {number} radius 
     * @param {HavokPlugin} havokPlugin 
     */
    constructor(pointA, pointB, radius, havokPlugin) {
        super({ type: PhysicsShapeType.CYLINDER, parameters: { pointA: pointA, pointB: pointB, radius: radius } }, havokPlugin);
    }
}

class PhysicsShapeBox extends PhysicsShape {
    /**
     * @param {glMatrix.ReadonlyVec3} center 
     * @param {glMatrix.ReadonlyQuat} rotation 
     * @param {glMatrix.vec3} extents 
     * @param {HavokPlugin} havokPlugin 
     */
    constructor(center, rotation, extents, havokPlugin) {
        super({ type: PhysicsShapeType.BOX, parameters: { center: center, rotation: rotation, extents: extents } }, havokPlugin);
    }
}

class PhysicsShapeConvexHull extends PhysicsShape {
    /**
     * @param {Mesh} mesh 
     * @param {HavokPlugin} havokPlugin 
     */
    constructor(mesh, havokPlugin) {
        super({ type: PhysicsShapeType.CONVEX_HULL, parameters: { mesh: mesh } }, havokPlugin);
    }
}

class PhysicsShapeMesh extends PhysicsShape {
    /**
     * @param {Mesh} mesh 
     * @param {HavokPlugin} havokPlugin 
     */
    constructor(mesh, havokPlugin) {
        super({ type: PhysicsShapeType.MESH, parameters: { mesh: mesh } }, havokPlugin);
    }
}

class PhysicsShapeContainer extends PhysicsShape {
    /**
     * 
     * @param {HavokPlugin} havokPlugin 
     */
    constructor(havokPlugin) {
        super({ type: PhysicsShapeType.CONTAINER, parameters: {} }, havokPlugin);
    }
}


class MeshAccumulator {
    /**
     * Constructor of the mesh accumulator
     * @param {Mesh} mesh - The mesh used to compute the world matrix.
     * @param {boolean} collectIndices - use mesh indices
     *
     * Merge mesh and its children so whole hierarchy can be used as a mesh shape or convex hull
     */
    constructor(mesh, collectIndices) {
        this._isRightHanded = false;
        this._collectIndices = collectIndices;
        /** @type {glMatrix.ReadonlyVec3[]} */
        this._vertices = [];
        /** @type {number[]} */
        this._indices = [];
    }

    /**
     * Adds a mesh to the physics engine.
     * @param {TransformNode} mesh The mesh to add.
     * @param {boolean} includeChildren Whether to include the children of the mesh.
     *
     * This method adds a mesh to the physics engine by computing the world matrix,
     * multiplying it with the body from world matrix, and then transforming the
     * coordinates of the mesh's vertices. It also adds the indices of the mesh
     * to the physics engine. If includeChildren is true, it will also add the
     * children of the mesh to the physics engine, ignoring any children which
     * have a physics impostor. This is useful for creating a physics engine
     * that accurately reflects the mesh and its children.
     */
    addNodeMeshes(mesh, includeChildren) {
        // Force absoluteScaling to be computed; we're going to use that to bake
        // the scale of any parent nodes into this shape, as physics engines
        // usually use rigid transforms, so can't handle arbitrary scale.
        const rootScaled = glMatrix.mat4.create();
        glMatrix.mat4.fromScaling(rootScaled, mesh._scale);

        if (mesh instanceof Mesh) {
            this._addMesh(mesh, rootScaled);
        }

        if (includeChildren) {
            const worldToRoot = glMatrix.mat4.create();
            glMatrix.mat4.invert(worldToRoot, mesh.getWorldMatrix());
            const worldToRootScaled = glMatrix.mat4.create();
            glMatrix.mat4.multiply(worldToRootScaled, worldToRoot, rootScaled);

            const children = mesh.getChildMeshes(false);
            //  Ignore any children which have a physics body.
            const transformNodes = children.filter((m) => !m.physicsBody);

            for (const m of transformNodes) {
                const childToWorld = m.getWorldMatrix();
                const childToRootScaled = glMatrix.mat4.create();
                glMatrix.mat4.multiply(childToRootScaled, childToWorld, worldToRootScaled);

                if (m instanceof Mesh) {
                    this._addMesh(m, childToRootScaled);
                }
            }
        }
    }

    /**
     * 
     * @param {Mesh} mesh 
     * @param {glMatrix.ReadonlyMat4} meshToRoot 
     */
    _addMesh(mesh, meshToRoot) {
        const meshData = mesh.meshData;
        const vertexData = meshData._positions;
        const numVerts = vertexData.length / 3;
        const indexOffset = this._vertices.length;
        for (let v = 0; v < numVerts; v++) {
            const pos = glMatrix.vec3.fromValues(vertexData[v * 3 + 0], vertexData[v * 3 + 1], vertexData[v * 3 + 2]);
            glMatrix.vec3.transformMat4(pos, pos, meshToRoot);
            this._vertices.push(pos);
        }

        if (this._collectIndices) {
            const meshIndices = meshData._indices;
            if (meshIndices) {
                for (let i = 0; i < meshIndices.length; i += 3) {
                    // Havok wants the correct triangle winding to enable the interior triangle optimization
                    if (this._isRightHanded) {
                        this._indices.push(meshIndices[i + 0] + indexOffset);
                        this._indices.push(meshIndices[i + 1] + indexOffset);
                        this._indices.push(meshIndices[i + 2] + indexOffset);
                    } else {
                        this._indices.push(meshIndices[i + 2] + indexOffset);
                        this._indices.push(meshIndices[i + 1] + indexOffset);
                        this._indices.push(meshIndices[i + 0] + indexOffset);
                    }
                }
            }
        }
    }

    /**
     * Allocate and populate the vertex positions inside the physics plugin.
     *
     * @param {HavokPlugin} plugin - The plugin to allocate the memory in.
     * @returns {PluginMemoryRef} An array of floats, whose backing memory is inside the plugin. The array contains the
     * positions of the mesh vertices, where a position is defined by three floats. You must call
     * freeBuffer() on the returned array once you have finished with it, in order to free the
     * memory inside the plugin..
     */
    getVertices(plugin) {
        const nFloats = this._vertices.length * 3;
        const bytesPerFloat = 4;
        const nBytes = nFloats * bytesPerFloat;
        const bufferBegin = plugin._malloc(nBytes);

        const ret = new Float32Array(plugin.HEAPU8.buffer, bufferBegin, nFloats);
        for (let i = 0; i < this._vertices.length; i++) {
            ret[i * 3 + 0] = this._vertices[i][0];
            ret[i * 3 + 1] = this._vertices[i][1];
            ret[i * 3 + 2] = this._vertices[i][2];
            // console.log(ret[i * 3 + 0], ret[i * 3 + 1], ret[i * 3 + 2]);
        }

        return { offset: bufferBegin, numObjects: nFloats };
    }

    /**
     * Releases a buffer allocated in the physics plugin.
     * @param {HavokPlugin} plugin - The plugin that owns the allocation.
     * @param {PluginMemoryRef} arr - The plugin memory reference to release.
     */
     freeBuffer(plugin, arr) {
        plugin._free(arr.offset);
    }

    /**
     * Allocate and populate the triangle indices inside the physics plugin
     *
     * @param {HavokPlugin} plugin - The plugin to allocate the memory in.
     * @returns {PluginMemoryRef} A new Int32Array, whose backing memory is inside the plugin. The array contains the indices
     * of the triangle positions, where a single triangle is defined by three indices. You must call
     * freeBuffer() on this array once you have finished with it, to free the memory inside the plugin..
     */
    getTriangles(plugin) {
        const bytesPerInt = 4;
        const nBytes = this._indices.length * bytesPerInt;
        const bufferBegin = plugin._malloc(nBytes);
        const ret = new Int32Array(plugin.HEAPU8.buffer, bufferBegin, this._indices.length);
        for (let i = 0; i < this._indices.length; i++) {
            ret[i] = this._indices[i];
        }

        return { offset: bufferBegin, numObjects: this._indices.length };
    }
}