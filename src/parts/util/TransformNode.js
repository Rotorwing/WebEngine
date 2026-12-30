class TransformNode {
    constructor(name) {
        this._name = name;
        this._position = glMatrix.vec3.create();
        this._rotation = glMatrix.quat.create();
        this._scale = glMatrix.vec3.fromValues(1, 1, 1);

        /** @type {TransformNode} */
        this._parent = null;
        this._children = [];
        this._dirtyTransform = true;
        this._dirtyUniforms = true;
        this._frozenTransform = false;
        this._unfreezable = false;

        this._worldMatrix = glMatrix.mat4.create();
        this._localMatrix = glMatrix.mat4.create();

        this.onDisposeObservable = new Observable();
    }

    get name() {
        return this._name;
    }

    set name(value) {
        this._name = value;
    }

    /**
     * @param {glMatrix.ReadonlyVec3} value 
     */
    set position(value) {
        this.dirtyTransform();
        glMatrix.vec3.copy(this._position, value);
    }
    setPosition(vec_x, y, z){
        this.dirtyTransform();
        if(Array.isArray(vec_x) || vec_x instanceof Object.getPrototypeOf(Int8Array)){
            glMatrix.vec3.set(this._position, vec_x[0], vec_x[1], vec_x[2]);
        }else{
            glMatrix.vec3.set(this._position, vec_x, y, z);
        }
    }
    setRotation(vec_x, y, z, w){
        this.dirtyTransform();
        if(Array.isArray(vec_x) || vec_x instanceof Object.getPrototypeOf(Int8Array)){
            glMatrix.quat.set(this._rotation, vec_x[0], vec_x[1], vec_x[2], vec_x[3]);
        }else{
            glMatrix.quat.set(this._rotation, vec_x, y, z, w);
        }
    }
    
    setScale(vec_x, y, z){
        this.dirtyTransform();
        if(Array.isArray(vec_x) || vec_x instanceof Object.getPrototypeOf(Int8Array)){
            glMatrix.vec3.set(this._scale, vec_x[0], vec_x[1], vec_x[2]);
        }else{
            glMatrix.vec3.set(this._scale, vec_x, y, z);
        }
    }

    /**
     * @param {glMatrix.ReadonlyQuat} value 
     */
    set rotation(value) {
        this.dirtyTransform()
        glMatrix.quat.copy(this._rotation, value);
    }

    /**
     * @param {glMatrix.ReadonlyVec3} value 
     */
    set scale(value) {
        this.dirtyTransform()
        glMatrix.vec3.copy(this._scale, value);
    }

    get position() {
        return this._position;
    }

    get rotation() {
        return this._rotation;
    }

    get scale() {
        return this._scale;
    }

    get parent() {
        return this._parent;
    }

    /**
     * @param {TransformNode} node 
     */
    set parent(node) {
        if(node == null){
            this.removeParent();
            return;
        }
        if(! (node instanceof TransformNode)){ throw Error("Parent must be a Transform Node not "+node)}
        if(node == this._parent){return;}

        if(this._parent){
            this._parent.children.pop(this);
        }
        this._parent = node;
        if(! (this in node.children)){
            node.children.push(this);
        }

        this.dirtyTransform();
    }
    removeParent(){
        if(this._parent){
            this._parent.children.pop(this);
            this._parent = null;
        }
    }

    /**
     * @returns {TransformNode[]}
     */
    get children(){
        return this._children;
    }

    /**
     * @param {TransformNode} node 
     */
    addChild(node){
        node.parent = this;
    }

    getAllDescendants(){
        let allChildren = [];
        for(let child of this.children){
            allChildren.push(child);
            if(child instanceof TransformNode){
                allChildren.push(...child.getAllDescendants());
            }
        }
        return allChildren;
    }

    dirtyTransform() {
        this._dirtyTransform = true;
        if(this._unfreezable){
            this._frozenTransform = false;
        }
        if(!this._frozenTransform){
            this.dirtyUniforms();
        }
    }

    freeze(unfreezable){
        this._unfreezable = unfreezable ?? false;
        this._frozenTransform = false;
        this.getWorldMatrix();
        this._frozenTransform = true;
    }

    unfreeze(){
        this._frozenTransform = true;
    }

    /**
     * @returns {glMatrix.ReadonlyMat4}
     */
    getWorldMatrix() {
        if(this._frozenTransform){
            return this._worldMatrix;
        }
        glMatrix.mat4.identity(this._worldMatrix);

        if (this._parent) {
            glMatrix.mat4.copy(this._worldMatrix, this._parent.getWorldMatrix());
        }

        let localMatrix = this.getLocalMatrix();

        glMatrix.mat4.multiply(this._worldMatrix, this._worldMatrix, localMatrix);
        return this._worldMatrix;
    }

    /**
     * @returns {glMatrix.ReadonlyMat4}
     */
    getLocalMatrix() {
        if(this._frozenTransform){
            return this._localMatrix;
        }
        if(!this._dirtyTransform){
            return this._localMatrix;
        }
        this._dirtyTransform = false;

        glMatrix.mat4.identity(this._localMatrix);
        glMatrix.mat4.fromRotationTranslationScale(this._localMatrix, this._rotation, this._position, this._scale);
        return this._localMatrix;
    }

    /**
     * @param {glMatrix.ReadonlyQuat} rotation 
     * @returns {glMatrix.ReadonlyQuat}
     */
    getWorldRotation(rotation){
        rotation = rotation ?? glMatrix.quat.create();
        if(!this.parent){
            glMatrix.quat.copy(rotation, this._rotation);
        }else{
            glMatrix.quat.multiply(rotation, this.parent.getWorldRotation(), this._rotation);
        }
        
        return rotation;
    }

    /**
     * @param {glMatrix.ReadonlyVec3} position 
     * @returns {glMatrix.ReadonlyVec3}
     */
    getWorldPosition(position){
        position = position ?? glMatrix.vec3.create();
        if(!this.parent){
            glMatrix.quat.copy(position, this._position);
        }else{
            glMatrix.vec3.transformMat4(position, this._position, this.parent.getWorldMatrix());
        }
        
        return position;
    }

    getWorldDirection(localVector){
        const out = glMatrix.vec3.create();
        glMatrix.vec3.transformQuat(out, localVector, this.getWorldRotation());
        return out;
    }

    dirtyUniforms(){
        this._dirtyUniforms = true;
    }
    cleanUniforms(){
        this._dirtyUniforms = false;
    }

    isDirtyUniforms(){
        return this._dirtyUniforms;
    }

    getUniformBuffer(){
        return [...this.getWorldMatrix()]
    }

    dispose(){
        this.onDisposeObservable.trigger(this);
    }


    /**
     * @param {String} suffix 
     * @param {TransformNode} parent 
     * @returns {TransformNode}
     */
    clone(suffix, parent){
        const node = this._makeShallowDuplicate(this.name+suffix);
        node.parent = parent ?? null;
        return node;
    }

    /**
     * @param {String} name 
     * @returns {TransformNode}
     */
    _makeShallowDuplicate(name){
        const newNode = new TransformNode(name);
        this.copyTransform(this, newNode);
        return newNode;
    }

    /**
     * @param {TransformNode} src 
     * @param {TransformNode} dst 
     */
    copyTransform(src, dst){
        dst._position = glMatrix.vec3.clone(src._position);
        dst._rotation = glMatrix.quat.clone(src._rotation);
        dst._scale = glMatrix.vec3.clone(src._scale);
        dst._dirtyTransform = true;
        dst._frozenTransform = src._frozenTransform;
        dst._unfreezable = src._unfreezable;
    }

    /**
     * @param {String} suffix 
     * @param {TransformNode} parent 
     * @returns {TransformNode}
     */
    cloneDeep(suffix, parent){
        const node = this.clone(suffix, parent);
        for (const child of this.children){
            if(child instanceof TransformNode){
                const childClone = child.cloneDeep(suffix, node);
                childClone.parent = node;
            }
        }
        
        return node;
    }
}