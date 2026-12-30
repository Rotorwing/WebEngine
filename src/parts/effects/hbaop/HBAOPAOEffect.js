class HBAOPAOEffect extends ComputeEffect {
    constructor(name, engine, shader) {
        super(name, engine, shader ?? ShaderStore.shaders['defaultHBAOAOEffectShader']);

        this.renderDescriptor = {
            label: 'HBAOPAOEffectRenderDescriptor',
            colorAttachments: [
            { // renderView
                view: undefined,
                clearValue: [0.0, 0.0, 0.0, 1.0],
                loadOp: 'clear',
                storeOp: 'store',
            }
            ],
            // depthStencilAttachment: {
            //     view: undefined,
            //     depthReadOnly: true,
            //     stencilReadOnly: true,
            // },
        };

        this.deinterleavedTextureArray;
        this.deferredNormalTexture;
        this.outputTextureArray;

        this.NUMB_DIRS = 16

        this.params = new Float32Array(2+2+16+this.NUMB_DIRS*4);
        this.paramsUniform;
    }

    setup(depthTextureArray, deferredNormal, outputTextureArray){
        const device = this._engine.device;

        this.deinterleavedTextureArray = depthTextureArray;
        this.deferredNormalTexture = deferredNormal;
        this.outputTextureArray = outputTextureArray;

        this.paramsUniform = new Uniform('HBAO-AO', device, this.params);
        this.updateParams();
        this.updateDirs();

        this.addTextureViewBinding(0);
        this.addTextureViewBinding(1);
        this.addTextureViewBinding(2);
        this.addUniformBinding(3, this.paramsUniform.buffer);

        this._build();
    }

    _build(){

        this.workgroupCount = [
            Math.ceil(this.deinterleavedTextureArray.width / 8),
            Math.ceil(this.deinterleavedTextureArray.height / 8),
            16
        ]

        this.setTextureView(0, this.deinterleavedTextureArray.view);
        this.setTextureView(1, this.deferredNormalTexture.view);
        this.setTextureView(2, this.outputTextureArray.view);
        // this.setUniform(3, this.paramsUniform.buffer);

        this.renderDescriptor.colorAttachments[0].view = this.outputTextureArray.view;

        this._buildBindGroup();
    }

    updateParams(){
        const proj = this._engine.camera.getProjectionMatrix();
        const view = this._engine._camera.getViewMatrix();
        // A = float2( 2/P._11, -2/P._22 ),  B = float2( -1/P._11, 1/P._22 )
        this.params[0] = 2/proj[0] / this.deinterleavedTextureArray.width;
        this.params[1] = -2/proj[5] / this.deinterleavedTextureArray.height;
        
        this.params[2] = -1/proj[0];
        this.params[3] = 1/proj[5];

        this.params.set(view, 4);

        this.paramsUniform?.writeBuffer(this._engine.device);
    }
    updateDirs(){
        for(let a = 0; a < this.NUMB_DIRS; a++){
            const dir = [
                Math.cos(a*Math.PI*2/this.NUMB_DIRS),
                Math.sin(a*Math.PI*2/this.NUMB_DIRS)
            ]
            this.params[20+a*4] = dir[0];
            this.params[20+a*4+1] = dir[1];
        }
        
        // shuffle dirs so they don't end up spatially correlated
        let tmp1,tmp2,indx;
        for(let a = 0; a < this.NUMB_DIRS; a++){
            tmp1 = this.params[20+a*4];
            tmp2 = this.params[20+a*4+1];
            indx = Math.floor(Math.random() * (a + 1));
            this.params[20+a*4] = this.params[20+indx*4];
            this.params[20+a*4+1] = this.params[20+indx*4+1];
            this.params[20+indx*4] = tmp1;
            this.params[20+indx*4+1] = tmp2;

        }

        // for(let a = 0; a < this.NUMB_DIRS; a++){
        //     const dir = [
        //         1, //a%2 * 2 - 1,
        //         0
        //     ]
        //     this.params[20+a*4] = dir[0];
        //     this.params[20+a*4+1] = dir[1];
        // }
        this.paramsUniform?.writeBuffer(this._engine.device);
    }

    setBindGroups(passEncoder){
        passEncoder.setBindGroup(0, this._bindGroup);
    }

    
    onRender(engine){
        super.onRender(engine);
        this.updateParams();
    }

    onResize(engine){
        this._build();
    }
}