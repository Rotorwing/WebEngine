class PortalableBody {
    constructor(engine, mesh, objProp) {
        /** @type {WebEngine} */
        this.engine = engine;

        /** @type {Mesh} */
        this.mesh = mesh;

        /** @type {[MeshPart]} */
        this.meshParts = [];

        /** @type {[Mesh]} */
        this.meshes = [];

        /** @type {PhysicsBody} */
        this.physicsBodies = [];

        this.generateMeshParts();
        this.buildMeshes();
        this.makeAggregates(objProp);

        this.mesh.portalableAggregate = this;
        this.mesh.physicsBodies = this.physicsBodies;

    }

    matchNormalToPart(normal) {
        for (let key in this.meshParts) {
            let part = this.meshParts[key];
            if (part.normalMatches(normal)) {
                return part;
            }
        }
        return null;
    }

    generateMeshParts() {
        const positions = this.mesh.meshData.positions;
        const indices = this.mesh.meshData.indices;
        const normals = this.mesh.meshData.normals;
        const uvs = this.mesh.meshData.uvs;
        
        for (let i = 0; i < indices.length; i += 3) {
            let t_vets = [];
            let t_norms = [];
            let t_uvs = [];
            for(let j = 0; j < 3; j++){
                const vertexIndex = indices[i + j];
                const vertex = glMatrix.vec3.fromValues(
                    positions[vertexIndex * 3],
                    positions[vertexIndex * 3 + 1],
                    positions[vertexIndex * 3 + 2]
                );
                const normal = glMatrix.vec3.fromValues(
                    normals[vertexIndex * 3],
                    normals[vertexIndex * 3 + 1],
                    normals[vertexIndex * 3 + 2]
                );
                const uv = [
                    uvs[vertexIndex * 2],
                    uvs[vertexIndex * 2 + 1]
                ];

                t_vets.push(vertex);
                t_norms.push(normal);
                t_uvs.push(uv);

                // console.log("Vertex:", vertex, "Normal:", normal, "UV:", uv);
            }

            let avgNormal = glMatrix.vec3.create();
            glMatrix.vec3.add(avgNormal, t_norms[0]);
            glMatrix.vec3.add(avgNormal, t_norms[1]);
            glMatrix.vec3.add(avgNormal, t_norms[2]);
            glMatrix.vec3.normalize(avgNormal, avgNormal);
            let part = this.matchNormalToPart(avgNormal);
            if (!part) {
                part = new MeshPart(avgNormal);
                this.meshParts.push(part);
            }
            part.addTriangle(t_vets[0], t_vets[1], t_vets[2], t_uvs[0], t_uvs[1], t_uvs[2], t_norms[0], t_norms[1], t_norms[2]);
        }

    }

    buildMeshes(){
        let id = 0;
        for(let part of this.meshParts){
            this.buildMesh(part, id);
            id++;
        }
    }

    updateMesh(mesh, config){
        var meshData = mesh.meshData;
        meshData._positions = config.vertices;
        meshData._normals = config.normals;
        meshData._uvs = config.uvs;
        meshData._indices = config.indices;
    }

    createMeshForPart(part, name){
        const meshData = new MeshData(name+"_mesh");
        meshData._positions = part.vertices;
        meshData._normals = part.normals;
        meshData._uvs = part.uvs;
        meshData._indices = part.indices;

        const partMesh = new Mesh(name, this.engine, meshData);
        partMesh.partData = part;
        return
    }

    buildMesh(part, id){
        const partMesh = this.createMeshForPart(this.mesh.name + "_part_" + id);
        partMesh.aggregate = this;

        this.updateMesh(partMesh, part);

        // partMesh.material = this.mesh.material;
        partMesh.material = new BABYLON.StandardMaterial("mat_part_" + id, this.mesh.getScene());
        partMesh.material.emissiveColor = new BABYLON.Color3(Math.random(), Math.random(), Math.random());
        partMesh.material.backFaceCulling = false;
        partMesh.material.disableLighting = true;

        partMesh.setPosition(this.mesh.position);
        partMesh.setRotation(this.mesh.rotation);
        partMesh.setScale(this.mesh.scaling);
        // partMesh.scaling.x *= -1;
        // partMesh.position.x *= -1;

        // partMesh.visibility = false;

        this.meshes.push(partMesh);

    }

    clearHoles(part){
        part.clearHoles();
        this.updateMesh(part.mesh, part);
        this.updateAggregate(part);
    }

    removeHole(part, id){
        part.removeHole(id);
        this.updateMesh(part.mesh, part);
        this.updateAggregate(part);
    }

    cutHole(part, holeVerts, id){
        let cutResult = part.cutHole3D(holeVerts, id);
        const config = {
            vertices: cutResult.positions,
            normals: [],
            uvs: cutResult.uvs,
            indices: []
        };
        for(let i = 0; i < cutResult.positions.length; i+=3){
            config.normals.push(part.normal.x, part.normal.y, part.normal.z);
        }
        config.indices = Array.from({length: cutResult.positions.length/3}, (_, i) => i);

        // console.log("Cut Result:", cutResult);

        this.updateMesh(part.mesh, config);

        this.updateAggregate(part);
    }

    updateAggregate(part){
        part.mesh.physicsBody.shape.dispose();
        const newShape = new PhysicsShapeMesh(part.mesh, this.engine.getPhysics());
        part.mesh.physicsBody.shape = newShape;
    }



    makeAggregates(objProp){
        const physicsPlugin = this.engine.getPhysics();
        for(let mesh of this.meshes){
            // console.log("Creating physics imposter for portalable part", part);
            ObjectLoader.makeImposter(mesh, objProp);
            const physicsBody = new PhysicsBody(mesh, PhysicsMotionType.STATIC, true, physicsPlugin);
            mesh.physicsBody = physicsBody;
            this.physicsBodies.push(physicsBody);
        }

        this.mesh.foreachPhysicsBody = (bodyCallback=>{
            for(let body of this.physicsBodies){
                bodyCallback(body);
            }
        });
    }

}

class MeshPart {
    constructor(normal){
        this.vertices = [];
        this.normal = normal ?? glMatrix.vec3.fromValues();
        this.uvs = [];
        this.normals = [];
        this.indices = [];

        this.mesh = null;

        this.origin = glMatrix.vec3.create();
        this.tangent = glMatrix.vec3.create();
        this.bitangent = glMatrix.vec3.create();

        this.projectionMatrix = glMatrix.mat3.create();
        this.unprojectionMatrix = glMatrix.mat3.create();

        this.projectedVertices = [];
        this.unwoundVertices = [];

        this.mergedMesh = null;

        this.holes = [];
        this.holeIds = [];
    }

    addTriangle(v1, v2, v3, uv1, uv2, uv3, n1, n2, n3) {
        const baseIndex = this.vertices.length / 3;

        this.vertices.push(...v1);
        this.vertices.push(...v2);
        this.vertices.push(...v3);

        this.normals.push(...n1);
        this.normals.push(...n2);
        this.normals.push(...n3);

        this.uvs.push(...uv1);
        this.uvs.push(...uv2);
        this.uvs.push(...uv3);

        this.indices.push(baseIndex, baseIndex + 1, baseIndex + 2);
    }

    normalMatches(otherNormal, threshold = 0.02) {
        return this.normal.dot(otherNormal) >= (1 - threshold);
    }

    clearHoles() {
        this.holes = [];
        this.holeIds = [];

        return this.getMeshData();
    }

    removeHole(id) {
        const index = this.holeIds.indexOf(id);
        if (index !== -1) {
            this.holes.splice(index, 1);
            this.holeIds.splice(index, 1);
        }

        return this.getMeshData();
    }

    cutHole3D(holeVerts, id) {
        if (this.unwoundVertices.length === 0) {
            this.computeAll();
        }

        const tmpMat = glMatrix.mat4.create();
        const tmpVec = glMatrix.vec3.create();
        let _holeVerts = holeVerts.map(
            v => {
                glMatrix.mat4.invert(tmpMat, this.mesh.getWorldMatrix());
                glMatrix.vec3.transformMat4(tmpVec, v, tmpMat);
                return this.get2DCoordinates(tmpVec);
            }
        );
        return this.cutHole2D(_holeVerts, id);
    }

    _addHole(holeVerts, id) {
        if(holeVerts[0].x !== undefined){
            holeVerts = holeVerts.map(v => [v.x, v.y]);
        }
        holeVerts = holeVerts.flat();

        this.holes.push(holeVerts);
        this.holeIds.push(id);
    }

    cutHole2D(holeVerts, id) {
        
        if(holeVerts) this._addHole(holeVerts, id);

        if (this.unwoundVertices.length === 0) {
            this.computeAll();
        }

        return this.getMeshData();
    
    }

    getMeshData(){
        if(this.holes.length > 0){
            return this._getCutMeshData();
        }else{
            return this._getOriginalMeshData();
        }
    }
    _getOriginalMeshData(){
        return {
            positions: this.vertices,
            uvs: this.uvs,
        };
    }
    _getCutMeshData() {

        console.log(this);

        if(meshViz.isActive()){
            meshViz.clear();
            meshViz.addPath(this.mergedMesh.unwindCoordinates(), 0);

            for(let hole of this.holes){
                const holeVerts2d = [];
                for (let i = 0; i < hole.length; i += 2) {
                    holeVerts2d.push(new glMatrix.vec2.fromValues(hole[i], hole[i + 1]));
                }
                meshViz.addPath(holeVerts2d, 1);
            }
            meshViz.redraw();
        }

        const allVerts = this.unwoundVertices.concat( ...this.holes.flat());
        const holeStartIndex = this.unwoundVertices.length / 2;
        const holeIndexes = [holeStartIndex];
        let lastIndex = holeStartIndex;
        for (let h = 0; h < this.holes.length-1; h++) {
            const nextAt = lastIndex + this.holes[h].length / 2;
            holeIndexes.push(nextAt);
            lastIndex = nextAt;
        }
        // const holeIndexes = Array.from({ length: holeVerts.length / 2 }, (_, index) => index * 2 + holeStartIndex);

        // console.log("All Verts:", allVerts);
        // console.log("Hole Indexes:", holeIndexes);
        // const newIndexes = earcut.default(allVerts, holeIndexes, 2);
        const newIndexes = earcut.default(allVerts, holeIndexes, 2);

        const newPositions3d = [];
        const newUVs = [];
        
        for (let i = 0; i < newIndexes.length; i += 3) {
            const idx1 = newIndexes[i] * 2;
            const idx2 = newIndexes[i + 1] * 2;
            const idx3 = newIndexes[i + 2] * 2;
            const p1 = glMatrix.vec2.fromValues(allVerts[idx1], allVerts[idx1 + 1]);
            const p2 = glMatrix.vec2.fromValues(allVerts[idx2], allVerts[idx2 + 1]);
            const p3 = glMatrix.vec2.fromValues(allVerts[idx3], allVerts[idx3 + 1]);

            const uv1 = this.getUVof2DPoint(p1) ?? [0,0];
            const uv2 = this.getUVof2DPoint(p2) ?? [0,0];
            const uv3 = this.getUVof2DPoint(p3) ?? [0,0];

            const P1 = this.get3DCoordinates(p1);
            const P2 = this.get3DCoordinates(p2);
            const P3 = this.get3DCoordinates(p3);

            newPositions3d.push(...P1, ...P2, ...P3);
            newUVs.push(...uv1, ...uv2, ...uv3);

        }
        return {
            positions: newPositions3d,
            uvs: newUVs,
        };
    }

    computeProjectionMatrix() {
        // use first edge to define tangent
        const edge1 = glMatrix.vec3.fromValues(this.vertices[3] - this.vertices[0], this.vertices[4] - this.vertices[1], this.vertices[5] - this.vertices[2]);
        this.tangent = glMatrix.vec3.create();
        glMatrix.vec3.normalize(this.tangent, edge1);

        // compute bitangent as cross product of normal and tangent
        this.bitangent = glMatrix.vec3.create();
        glMatrix.vec3.cross(this.bitangent, this.normal, this.tangent);
        glMatrix.vec3.normalize(this.bitangent, this.bitangent);

        // use p0 as origin
        this.origin = glMatrix.vec3.fromValues(this.vertices[0], this.vertices[1], this.vertices[2]);

        const u = this.tangent;
        const v = this.bitangent;
        const n = this.normal;
        const o = this.origin;

        // Construct the projection matrix
        // this.projectionMatrix = BABYLON.Matrix.FromValues(
        //     u.x, u.y, u.z, -BABYLON.Vector3.Dot(u, o),
        //     v.x, v.y, v.z, -BABYLON.Vector3.Dot(v, o),
        //     n.x, n.y, n.z, -BABYLON.Vector3.Dot(n, o),
        //     0, 0, 0, 1
        // );
        this.projectionMatrix = glMatrix.mat4.fromValues(
            u.x, v.x, n.x, 0,
            u.y, v.y, n.y, 0,
            u.z, v.z, n.z, 0,
            -BABYLON.Vector3.Dot(u, o), -BABYLON.Vector3.Dot(v, o), -BABYLON.Vector3.Dot(n, o), 1
        );

        this.unprojectionMatrix = glMatrix.mat4.create();
        glMatrix.mat4.invert(this.unprojectionMatrix, this.projectionMatrix);

    }

    unwind2DCoordinates() {
        return this.unwoundVertices = this.mergedMesh.unwindCoordinates().map(v => [v[0], v[1]]).flat();
    }

    get2DCoordinates(localPos) {
        const pos2d = glMatrix.vec3.create();
        glMatrix.vec3.transformMat4(pos2d, localPos, this.projectionMatrix);
        return glMatrix.vec2.fromValues(pos2d[0], pos2d[1]);
    }

    get3DCoordinates(uv) {
        uv = this._ensureVector2(uv);
        const localPos = glMatrix.vec3.fromValues(uv[0], uv[1], 0);
        const worldPos = glMatrix.vec3.create();
        return glMatrix.vec3.transformMat4(worldPos, localPos, this.unprojectionMatrix);
    }

    computeProjectedVerts() {
        this.projectedVertices = [];
        for (let i = 0; i < this.vertices.length; i += 3) {
            const worldPos = glMatrix.vec3.fromValues(this.vertices[i], this.vertices[i + 1], this.vertices[i + 2]);
            const uv = this.get2DCoordinates(worldPos);
            this.projectedVertices.push(uv[0], uv[1]);
        }
    }

    computeMergedMesh() {
        this.mergedMesh = new MergedMeshStructure(this.projectedVertices);
    }

    getUVof2DPoint(point2d) {
        point2d = this._ensureVector2(point2d);
        for (let i = 0; i < this.indices.length; i += 3) {
            const idx1 = this.indices[i];
            const idx2 = this.indices[i + 1];
            const idx3 = this.indices[i + 2];

            const p1 = glMatrix.vec2.fromValues(this.projectedVertices[idx1 * 2], this.projectedVertices[idx1 * 2 + 1]);
            const p2 = glMatrix.vec2.fromValues(this.projectedVertices[idx2 * 2], this.projectedVertices[idx2 * 2 + 1]);
            const p3 = glMatrix.vec2.fromValues(this.projectedVertices[idx3 * 2], this.projectedVertices[idx3 * 2 + 1]);

            const uv1 = glMatrix.vec2.fromValues(this.uvs[idx1 * 2], this.uvs[idx1 * 2 + 1]);
            const uv2 = glMatrix.vec2.fromValues(this.uvs[idx2 * 2], this.uvs[idx2 * 2 + 1]);
            const uv3 = glMatrix.vec2.fromValues(this.uvs[idx3 * 2], this.uvs[idx3 * 2 + 1]);

            const barycentric = this.getBarycentricCoordinates(point2d, p1, p2, p3);

            if (barycentric[0] >= 0 && barycentric[1] >= 0 && barycentric[2] >= 0) {
                const uv = glMatrix.vec2.create();
                glMatrix.vec2.scaleAndAdd(uv, uv1, barycentric[0]);
                glMatrix.vec2.scaleAndAdd(uv, uv2, barycentric[1]);
                glMatrix.vec2.scaleAndAdd(uv, uv3, barycentric[2]);
                return uv;
            }
        }
        return null; // Point not found in any triangle
    }

    getBarycentricCoordinates(point2d, uv1, uv2, uv3) {
        point2d = this._ensureVector2(point2d);
        uv1 = this._ensureVector2(uv1);
        uv2 = this._ensureVector2(uv2);
        uv3 = this._ensureVector2(uv3);

        const v0 = glMatrix.vec2.subtract(glMatrix.vec2.create(), uv3, uv1);
        const v1 = glMatrix.vec2.subtract(glMatrix.vec2.create(), uv2, uv1);
        const v2 = glMatrix.vec2.subtract(glMatrix.vec2.create(), point2d, uv1);

        const dot00 = glMatrix.vec2.dot(glMatrix.vec2.create(), v0, v0);
        const dot01 = glMatrix.vec2.dot(glMatrix.vec2.create(), v0, v1);
        const dot02 = glMatrix.vec2.dot(glMatrix.vec2.create(), v0, v2);
        const dot11 = glMatrix.vec2.dot(glMatrix.vec2.create(), v1, v1);
        const dot12 = glMatrix.vec2.dot(glMatrix.vec2.create(), v1, v2);

        const invDenom = 1 / (dot00 * dot11 - dot01 * dot01);
        const u = (dot11 * dot02 - dot01 * dot12) * invDenom;
        const v = (dot00 * dot12 - dot01 * dot02) * invDenom;

        return glMatrix.vec3.fromValues(u, v, 1 - u - v);
    }

    computeAll(){
        this.computeProjectionMatrix();
        this.computeProjectedVerts();
        this.computeMergedMesh();

        this.unwoundVertices = this.unwind2DCoordinates();

    }

    _ensureVector2(uv) {
        if (uv instanceof Float32Array && uv.length == 2) {
            return uv;
        } else if (Array.isArray(uv) && uv.length === 2) {
            return glMatrix.vec2.fromValues(uv[0], uv[1]);
        } else {
            throw new Error("Invalid UV format. Expected glMatrix.Vector2 or [u, v] array.");
        }
    }

}

class MergedMeshStructure{
    constructor(verts){

        this.nodes = [];
        this.mergedNodes = [];
        this._verts = [];

        this.boundary = [];

        if(typeof verts[0] === 'number'){
            for(let i = 0; i < verts.length; i+=2){
                this._verts.push(glMatrix.vec2.fromValues(verts[i], verts[i+1]));
            }
        }else{
            this._verts = verts;
        }

        this._generatePass(this._verts);
        this._connectPass();
        this._mergePass();
        this._boundaryPass();
    }

    unwindCoordinates() {
        return this.boundary.map(node => node.coords);
    }

    computeCG() {
        let center = glMatrix.vec3.clone(this.mergedNodes[0].coords);
        for (let i = 1; i < this.mergedNodes.length; i++) {
            center = center.add(this.mergedNodes[i].coords);
        }
        center = center.scale(1 / this.mergedNodes.length);
        return center;
    }

    _generatePass(verts){
        let id = 0;
        for(let coords of verts){
            let node = new MergedMeshNode(coords, id, []);
            this.nodes.push(node);

            id ++;
        }
    }

    _connectPass(){
        for(let i = 0; i < this.nodes.length; i++){
            let tri = i % 3;
            let ind = i - tri;
            let nodeA = this.nodes[i];
            let nodeB = this.nodes[(ind + (tri + 1) % 3)];
            this._connectNodes(nodeA, nodeB);
        }
    }

    _connectNodes(nodeA, nodeB){
        nodeA.connectedNodes.push(nodeB);
        nodeB.connectedNodes.push(nodeA);
    }

    _mergePass(tolerance = 0.01){
        for(let node of this.nodes){
            this.mergedNodes.push(node.clone());
        }
        for(let i = 0; i < this.mergedNodes.length; i++){
            let nodeA = this.mergedNodes[i];
            for(let j = i+1; j < this.mergedNodes.length; j++){
                let nodeB = this.mergedNodes[j];
                if(nodeA.coords.subtract(nodeB.coords).length() < tolerance){
                    this._mergeNodes(nodeA, nodeB);
                    j--; // Adjust index after merging
                }
            }
        }
    }

    _mergeNodes(nodeA, nodeB){
        if(nodeA === nodeB) return;

        // Merge nodeB into nodeA
        nodeA.connectedNodes = [...new Set([...nodeA.connectedNodes, ...nodeB.connectedNodes])];
        nodeA.connectedNodes = nodeA.connectedNodes.filter(n => n !== nodeB);

        // Update connected nodes of nodeB to point to nodeA
        for(let connectedNode of nodeB.connectedNodes){
            connectedNode.connectedNodes = connectedNode.connectedNodes.map(n => n === nodeB ? nodeA : n);
        }

        nodeA.addOldId(nodeB.id);

        // Remove nodeB from the nodes list
        this.mergedNodes = this.mergedNodes.filter(n => n !== nodeB);
    }


    _boundaryPass(){
        for(let node of this.mergedNodes){
            const newNode = node.clone();
            newNode.connectedNodes = [];
            this.boundary.push(newNode);
        }

        for(let i = 0; i < this.boundary.length; i++){
            const mergedNodeA = this.mergedNodes[i];
            const boundaryNodeA = this.boundary[i];
            
            const associatedNodesA = this.findProximateNodes(mergedNodeA.coords, 0.01);
            let nodeAConnected = associatedNodesA.flatMap(node => node.connectedNodes);

            for(let nodeB of mergedNodeA.connectedNodes){
                const associatedNodesB = this.findProximateNodes(nodeB.coords, 0.01);

                // let nodeBConnections = associatedNodesB.flatMap(node => node.connectedNodes);

                let connectionCount = 0;
                for(let connected of nodeAConnected){
                    if(associatedNodesB.includes(connected)){
                        connectionCount++;
                    }
                }

                if(connectionCount == 1){
                    const boundaryNodeB = this.getNodeById(this.boundary, associatedNodesB[0].id);
                    this._connectNodes(boundaryNodeA, boundaryNodeB);
                }
            }

        }

        this.boundary = this._sortNodes(this.boundary);
    }

    _sortNodes(nodes){
        if(nodes.length === 0) return [];
        let sorted = [nodes[0]];
        let used = new Set([nodes[0].id]);

        while(sorted.length < nodes.length){
            let lastNode = sorted[sorted.length - 1];
            let nextNode = null;
            for(let candidate of lastNode.connectedNodes){
                if(!used.has(candidate.id)){
                    nextNode = candidate;
                    break;
                }
            }
            if(nextNode){
                sorted.push(nextNode);
                used.add(nextNode.id);
            }else{
                break; // No more connected nodes to add
            }
        }

        return sorted;
    }

    getNodeById(nodes, id){
        for(let node of nodes){
            if(node.id === id){
                return node;
            }
        }
        return null;
    }

    findProximateNodes(position, threshold = 0.01){
        let proximateNodes = [];
        for(let node of this.nodes){
            if(node.coords.subtract(position).length() < threshold){
                proximateNodes.push(node);
            }
        }
        return proximateNodes;
    }

}
class MergedMeshNode{
    constructor(coords, id, connectedNodes){
        this.coords = coords;
        this.id = id;
        this.connectedNodes = connectedNodes ?? [];

        this.oldIds = [];
    }

    hadId(id){
        return this.oldIds.includes(id);
    }

    addOldId(id){
        if(!this.hadId(id)){
            this.oldIds.push(id);
        }
    }

    clone(){
        const node = new MergedMeshNode(this.coords.clone(), this.id, [...this.connectedNodes]);
        node.oldIds = [...this.oldIds];
        return node;
    }
}
