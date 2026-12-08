class TransformNode {
    constructor(name) {
        this._name = name;
        this._position = glMatrix.vec3.create();
        this._rotation = glMatrix.quat.create();
        this._scale = glMatrix.vec3.fromValues(1, 1, 1);
        this._parent = null;
        this._children = [];
        this._dirtyTransform = true;
        this._frozenTransform = false;
        this._unfreezable = false;

        this._worldMatrix = glMatrix.mat4.create();
        this._localMatrix = glMatrix.mat4.create();

        this.onDisposeObservable = new Listenable();
    }

    get name() {
        return this._name;
    }

    set name(value) {
        this._name = value;
    }

    set position(value) {
        this.dirtyTransform()
        this._position = value;
    }

    set rotation(value) {
        this.dirtyTransform()
        this._rotation = value;
    }

    set scale(value) {
        this.dirtyTransform()
        this._scale = value;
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
    }
    removeParent(){
        if(this._parent){
            this._parent.children.pop(this);
            this._parent = null;
        }
    }
    get children(){
        return this._children;
    }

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

    getWorldRotation(rotation){
        rotation = rotation ?? glMatrix.quat.create();
        if(!this.parent){
            glMatrix.quat.copy(rotation, this._rotation);
        }else{
            glMatrix.quat.multiply(rotation, this.parent.getWorldRotation(), this._rotation);
        }
        
        return rotation;
    }

    getWorldPosition(position){
        position = position ?? glMatrix.vec3.create();
        if(!this.parent){
            glMatrix.quat.copy(position, this._position);
        }
        glMatrix.vec3.transformMat4(position, this._position, this.parent.getWorldMatrix());
        
        return position;
    }

    getUniformBuffer(){
        return [...this.getWorldMatrix()]
    }

    dispose(){
        this.onDisposeObservable.trigger(this);
    }


    clone(suffix, parent){
        const node = this._makeShallowDuplicate(this.name+suffix);
        node.parent = parent ?? null;
        return node;
    }
    _makeShallowDuplicate(name){
        const newNode = new TransformNode(name);
        this.copyTransform(this, newNode);
        return newNode;
    }
    copyTransform(src, dst){
        dst._position = glMatrix.vec3.clone(src._position);
        dst._rotation = glMatrix.quat.clone(src._rotation);
        dst._scale = glMatrix.vec3.clone(src._scale);
        dst._dirtyTransform = true;
        dst._frozenTransform = src._frozenTransform;
        dst._unfreezable = src._unfreezable;
    }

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