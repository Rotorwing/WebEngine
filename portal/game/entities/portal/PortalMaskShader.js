class PortalMaskShader extends StencilMaskShader {
    constructor(label){
        super( label ?? "portalMaskShader");

        this.pipelineSettings.primitive = {
            topology: 'triangle-list',
            cullMode: 'back',
        };
        this.pipelineSettings.depthStencil = {
            depthWriteEnabled: false,
            depthCompare: 'less-equal',
            format: 'depth24plus-stencil8',

            stencilFront: {
            compare: 'always',
            failOp: 'keep',
            depthFailOp: 'keep', // depth test fails aka volume extends past mesh
            passOp: 'increment-wrap',
            },
            // stencilBack: {
            // compare: 'always',
            // failOp: 'keep',
            // depthFailOp: 'keep', // depth test fails aka volume extends past mesh
            // passOp: 'decrement-wrap',
            // },
        };
    }
}

const defaultPortalMaskShader = new PortalMaskShader('defaultPortalMaskShader');

ShaderStore.addShader(defaultPortalMaskShader);